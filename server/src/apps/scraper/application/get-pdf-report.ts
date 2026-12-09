import {
  httpClient,
  HttpStatusCode
} from "../../../shared/infrastructure/http";
import { ReportNotYetAvailable } from "../domain/report-not-yet-available.error";
import { AxiosError } from "axios";
import { logger } from "../../../shared/infrastructure/logging";

export { getPdfReport };

const baseUrl = "https://www.mscbs.gob.es";
const urlPath =
  "profesionales/saludPublica/ccayes/alertasActual/nCov/documentos";
const pdfNamePrefix = "Actualizacion";
const possiblePdfNameSuffixes = ["COVID-19", "COVID", "COVID_1200"];
const MAX_ATTEMPTS = 3;

function getPossiblePdfNames(reportIndex: number): string[] {
  return possiblePdfNameSuffixes.map(
    (pdfNameSuffix: string) =>
      `${pdfNamePrefix}_${reportIndex}_${pdfNameSuffix}.pdf`
  );
}

function getPossibleUrls(reportIndex: number): string[] {
  return getPossiblePdfNames(reportIndex).map(
    (pdfName: string) => `${baseUrl}/${urlPath}/${pdfName}`
  );
}

// The ministry's server drops a connection every now and then, which doesn't
// mean the report isn't there.
async function fetchPdf(url: string): Promise<ArrayBuffer | null> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await httpClient.get<ArrayBuffer>(url, {
        responseType: "arraybuffer"
      });

      if (response.status === HttpStatusCode.OK) {
        return response.data;
      }
    } catch (error) {
      const { message, response } = error as AxiosError;
      logger.warn(`[SCRAPER] Fetching report... ${message}`);

      if (response !== undefined) {
        return null;
      }
    }
  }

  return null;
}

async function getPdfReport(reportIndex: number): Promise<ArrayBuffer> {
  const possibleUrls: string[] = getPossibleUrls(reportIndex);

  for (const possibleUrl of possibleUrls) {
    const pdf = await fetchPdf(possibleUrl);

    if (pdf !== null) {
      logger.info("[SCRAPER] Fetching report... OK");
      return pdf;
    }
  }

  throw new ReportNotYetAvailable(reportIndex);
}
