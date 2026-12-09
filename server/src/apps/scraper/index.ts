import * as pdfParse from "pdf-parse";
import * as cron from "node-cron";

import { parseReport } from "./application/parse-report";
import { findScraperConfig } from "../../shared/application/find-scraper-config";
import { MongoDoc } from "../../shared/infrastructure/database/interfaces/mongo-doc.type";
import { ScraperConfig } from "../../shared/domain/scraper-config.interface";
import { getPdfReport } from "./application/get-pdf-report";
import { logger } from "../../shared/infrastructure/logging";
import { Report } from "../../shared/domain/report.interface";
import { ReportModel } from "../../shared/infrastructure/database/models/report.model";
import { reportValidationSchema } from "../../shared/infrastructure/validation/schemas/report.validation-schema";
import { validateOne } from "../../shared/infrastructure/validation";
import { ReportNotYetAvailable } from "./domain/report-not-yet-available.error";
import { CRON_EXPRESSION, LAST_SUPPORTED_REPORT_INDEX } from "./constants";

export { runUntilGetUpToDate, scheduleRun };

function scheduleRun(): void {
  logger.info(
    `[SCRAPER] Scheduling run with cron expression ${CRON_EXPRESSION}...`
  );
  cron.schedule(CRON_EXPRESSION, async () => {
    try {
      await run();
    } catch (error) {
      logger.error(error);
    }
  });
  logger.info(
    `[SCRAPER] Scheduling run with cron expression ${CRON_EXPRESSION}... OK`
  );
}

async function runUntilGetUpToDate(): Promise<void> {
  logger.info(`[SCRAPER] Getting metrics up to date...`);
  while (true) {
    try {
      await run();
    } catch (error) {
      if (error instanceof ReportNotYetAvailable) {
        logger.info("[SCRAPER] Getting metrics up to date... OK");
        break;
      }
      throw error;
    }
  }
}

async function run(): Promise<void> {
  logger.info(`[SCRAPER] STARTED`);
  const scraperConfig: MongoDoc<ScraperConfig> = await findScraperConfig();

  if (scraperConfig.nextReportIndex > LAST_SUPPORTED_REPORT_INDEX) {
    logger.info(
      `[SCRAPER] Report number ${LAST_SUPPORTED_REPORT_INDEX} is the last one supported`
    );
    throw new ReportNotYetAvailable(scraperConfig.nextReportIndex);
  }

  logger.info(
    `[SCRAPER] Fetching report number ${scraperConfig.nextReportIndex}`
  );
  const pdfBuffer: ArrayBuffer = await getPdfReport(
    scraperConfig.nextReportIndex
  );
  logger.info(`[SCRAPER] Parsing report...`);
  const parsedPdf = await pdfParse(pdfBuffer);
  const parsedReport: Report = parseReport(parsedPdf.text);
  logger.info(`[SCRAPER] Parsing report... OK`);
  const report: Report = validateOne(
    {
      timestamp: parsedReport.timestamp,
      data: parsedReport.data
    },
    reportValidationSchema
  );

  await ReportModel.create(report);
  scraperConfig.nextReportIndex = scraperConfig.nextReportIndex + 1;
  await scraperConfig.save();
  logger.info(`[SCRAPER] FINISHED`);
}
