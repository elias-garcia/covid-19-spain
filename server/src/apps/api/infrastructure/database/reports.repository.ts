import { MongooseFilterQuery } from "mongoose";

import { ReportsFilters } from "../../domain/reports-filters.interface";
import { MongoDoc } from "../../../../shared/infrastructure/database/interfaces/mongo-doc.type";
import {
  Field,
  Report,
  ReportData
} from "../../../../shared/domain/report.interface";
import { ReportModel } from "../../../../shared/infrastructure/database/models/report.model";
import { AccumulatedValues } from "../../../../shared/domain/accumulated-values.interface";

export { getAll, getAccumulatedValues };

const DEFAULT_SORT_ORDER: Partial<Record<
  keyof Pick<Report, "timestamp">,
  "asc" | "desc"
>> = {
  timestamp: "asc"
};

function buildGetAllFiltersQuery(
  filters: Omit<ReportsFilters, "limit">
): MongooseFilterQuery<MongoDoc<Report>> {
  const timestampFilter = {
    ...(filters.from !== undefined || filters.to !== undefined
      ? {
          timestamp: {
            ...(filters.from !== undefined ? { $gte: filters.from } : {}),
            ...(filters.to !== undefined ? { $lte: filters.to } : {})
          }
        }
      : {})
  };

  return {
    ...timestampFilter
  };
}

function buildGetAllSort(
  sortField: keyof Pick<Report, "timestamp"> | undefined,
  sortOrder: "asc" | "desc" | undefined
): Partial<Record<keyof Pick<Report, "timestamp">, "asc" | "desc">> {
  if (sortField === undefined || sortOrder === undefined) {
    return DEFAULT_SORT_ORDER;
  }

  return { [sortField]: sortOrder };
}

function buildGetAllAggregationPipeline(
  filtersQuery: MongooseFilterQuery<MongoDoc<Report>>,
  autonomousCommunities: string[]
): {}[] {
  return [
    { $match: filtersQuery },
    {
      $project: {
        timestamp: 1,
        data: {
          $filter: {
            input: "$data",
            as: "dataItem",
            cond: {
              $in: ["$$dataItem.autonomousCommunity", autonomousCommunities]
            }
          }
        }
      }
    }
  ];
}

async function getAll(filters: ReportsFilters): Promise<MongoDoc<Report>[]> {
  const filtersQuery = buildGetAllFiltersQuery({
    to: filters.to,
    from: filters.from,
    autonomousCommunities: filters.autonomousCommunities
  });
  const sort = buildGetAllSort(filters.sortField, filters.sortOrder);
  const limit: number = filters.limit || 0;

  if (filters.autonomousCommunities === undefined) {
    return ReportModel.find(filtersQuery)
      .sort(sort)
      .limit(limit)
      .exec();
  }

  const aggregationPipeline = buildGetAllAggregationPipeline(
    filtersQuery,
    filters.autonomousCommunities
  );

  return ReportModel.aggregate(aggregationPipeline)
    .sort(sort)
    .limit(limit)
    .exec();
}

const FIELDS: Field[] = ["cases", "deaths", "hospitalized", "icu", "recovered"];

function sumValues(report: Report, field: Field): number {
  return report.data.reduce(
    (total: number, { values }: ReportData) => total + (values[field] || 0),
    0
  );
}

// The last two reports that have the figure for some autonomous community.
async function getLatestWith(field: Field): Promise<MongoDoc<Report>[]> {
  return ReportModel.find({
    data: { $elemMatch: { [`values.${field}`]: { $ne: null } } }
  })
    .sort({ timestamp: -1 })
    .limit(2)
    .exec();
}

async function getAccumulatedValues(): Promise<AccumulatedValues> {
  const values = await Promise.all(
    FIELDS.map(async (field: Field) => {
      const [latest, previous] = await getLatestWith(field);

      if (latest === undefined) {
        return { total: 0, diffWithYesterday: 0, timestamp: null };
      }

      const total = sumValues(latest, field);

      return {
        total,
        diffWithYesterday:
          previous === undefined ? 0 : total - sumValues(previous, field),
        timestamp: latest.timestamp
      };
    })
  );
  const [cases, deaths, hospitalized, icu, recovered] = values;

  return { cases, deaths, hospitalized, icu, recovered };
}
