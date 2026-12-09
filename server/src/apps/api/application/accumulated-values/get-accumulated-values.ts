import * as reportsRepository from "../../infrastructure/database/reports.repository";
import { AccumulatedValues } from "../../../../shared/domain/accumulated-values.interface";

export { getAccumulatedValues };

async function getAccumulatedValues(): Promise<AccumulatedValues> {
  return reportsRepository.getAccumulatedValues();
}
