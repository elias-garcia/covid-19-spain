import * as database from "./shared/infrastructure/database";
import * as dataInitializer from "./apps/data-initializer";
import * as scraper from "./apps/scraper";
import * as api from "./apps/api";
import { logger } from "./shared/infrastructure/logging";
import { checkFirstRun } from "./shared/application/check-first-run";

async function main(): Promise<void> {
  try {
    await database.connect();

    const isFirstRrun: boolean = await checkFirstRun();

    logger.info(
      "[MAIN] Checking if the app is being ran for the first time..."
    );
    if (isFirstRrun) {
      logger.info(
        "[MAIN] Checking if the app is being ran for the first time... TRUE"
      );
      await dataInitializer.run();
    } else {
      logger.info(
        "[MAIN] Checking if the app is being ran for the first time... FALSE"
      );
      logger.info("[MAIN] Skipping data-initialization");
    }
    scraper.scheduleRun();
    api.bootstrap();
    // There are hundreds of reports to catch up with, so the API doesn't wait
    // for them, and a run that was stopped half way goes on from where it was.
    await scraper.runUntilGetUpToDate();
  } catch (error) {
    logger.error(error);
  }
}

main();
