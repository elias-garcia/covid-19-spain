# COVID-19 Spain

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dashboard-dark.png">
  <source media="(prefers-color-scheme: light)" srcset=".github/readme/dashboard-light.png">
  <img src=".github/readme/dashboard-light.png" alt="The dashboard for 29 March 2022: total cases, hospitalized, in ICU, deaths and recovered, each with the change since the report before and, for the figures the ministry stopped publishing, the date of the last one; below, a map of Spain shaded by cases in each autonomous community.">
</picture>

A REST API and a dashboard with the COVID-19 figures for each of Spain's autonomous communities, taken straight from the PDF reports the Ministry of Health published.

The project dates from the first weeks of the pandemic, March and April 2020. Spain only published the figures as PDFs, and the media showed a few national charts. This project reads the reports, turns them into structured data and exposes it through an API, so anyone can filter by region and date and draw their own charts. It covers 557 reports, from February 2020 to March 2022. The dashboard is one of those charts.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/historical-dark.png">
  <source media="(prefers-color-scheme: light)" srcset=".github/readme/historical-light.png">
  <img src=".github/readme/historical-light.png" alt="The Historical page: confirmed cases and deaths over time in Madrid, Cataluña, Andalucía, País Vasco, Comunidad Valenciana and Galicia, from February 2020 to March 2022, with the sharp rise in cases of the last winter.">
</picture>

## How it works

1. **Seed.** On the first run, the server loads the regions and the first reports, which ship with the repo.
2. **Scrape.** A scraper downloads the next report from the ministry's website, extracts its text with `pdf-parse` and parses the tables with the figures for each region. When the server starts it catches up with every report it doesn't have yet. A cron job still checks for a new one every hour, as it did in 2020, though there are none left to read.
3. **Validate and store.** Each report is validated and saved in MongoDB. The reports changed format often, so a value that a report doesn't include is stored as `null`.
4. **Serve.** An Express API returns the reports, filtered by date range and region, and the latest totals with the change since the report before.
5. **Show.** A React dashboard shows the latest totals and a map by region, and a Historical page compares regions over time. A total the ministry stopped publishing shows the date it goes up to.

The figures for each region:

- **Cases**: confirmed cases, in every report.
- **Deaths**: deaths from COVID-19, in every report.
- **Hospitalized**: people admitted to hospital, until 16 April 2021.
- **ICU**: people admitted to intensive care, until 16 April 2021.
- **Recovered**: people who recovered, until 4 May 2020.

These are the ministry's figures as it published them. It changed how it counted more than once and regions corrected their totals, so some series have steps: Madrid's hospitalizations, for example, jump when it starts to report the total instead of the people in hospital that day.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/hospitalized-dark.png">
  <source media="(prefers-color-scheme: light)" srcset=".github/readme/hospitalized-light.png">
  <img src=".github/readme/hospitalized-light.png" alt="People admitted to hospital and to intensive care by region, from March 2020 to April 2021, with Madrid well above the rest and steps where regions corrected their totals.">
</picture>

## Reading the reports

The ministry published 670 reports, and no two periods look the same. The parser handles the 550 that go from number 37 to number 586 (the first ones ship with the repo):

- **Up to report 76** there is a single table with every figure.
- **From report 77** the cases are in one table and the hospitalizations, ICU admissions, deaths and recoveries in another. Later the deaths get their own table, and in the last reports they are back with the cases.
- **The text of a PDF has no cells.** A row can be split across lines, two tables side by side come out with their rows interleaved, and an empty cell leaves no trace. So the parser finds each table by its rows, tells them apart by their headings and, when a row is missing cells, looks for the only way to place the rest that makes sense.

The reports themselves are the check: in each one, the cases of the regions add up to the total the ministry prints, except in four where the report's own total doesn't match its rows.

Two reports, 234 and 266, come without the table of hospitalizations in the text of the PDF, so they have no figures for them.

Report 587, from 1 April 2022, is where it stops. From then on the ministry only counted the cases of people over 60, so its figures can't be compared with the earlier ones.

## Status

The hosted dashboard and API ran on Heroku's free plan and are no longer online. The code still installs, builds and runs on Node 24, with the dependencies it had in 2020.

The first start downloads 550 reports, about 750 MB, which takes ten to fifteen minutes. The API answers from the first moment with the reports it has so far, and if the server stops half way it goes on from where it was the next time.

## Running it locally

### With Docker

1. Copy `server/.env.template` to `server/.env`.
2. Run:

   ```shell
   # development, with hot reload: dashboard on http://localhost:4200
   docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build

   # production: dashboard on http://localhost
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build
   ```

The API is on http://localhost:3000 in both. The images use Node 24 and MongoDB 7.

### Without Docker

You need Node and MongoDB.

```shell
# API, on the port in server/.env
cd server
cp .env.template .env   # point MONGODB_URI at your MongoDB
npm install
npm run build
npm run start:prod

# Dashboard
cd frontend
npm install
REACT_APP_API_URL=http://localhost:3000 NODE_OPTIONS=--openssl-legacy-provider npm run start:dev
```

Create React App 3 needs `--openssl-legacy-provider` on Node 17 and later, for `npm run build` too.

## REST API

The repo includes a Postman collection with every endpoint and its query parameters.

### GET /autonomous-communities

Lists the autonomous communities, with the values the `autonomousCommunities` parameter of `GET /reports` accepts.

### GET /reports

Lists the reports, each with the values for every autonomous community.

| Query parameter         | Description                                                              |
| ----------------------- | ------------------------------------------------------------------------ |
| `from`                  | Only reports from this date, in ISO 8601                                 |
| `to`                    | Only reports up to this date, in ISO 8601                                |
| `autonomousCommunities` | A comma-separated list of the communities to include                     |
| `sortField`             | The field to sort by                                                     |
| `sortOrder`             | `asc` or `desc`                                                          |
| `limit`                 | How many reports to return; `limit=1` with `sortOrder=desc` gives the latest |

### GET /accumulated-values

Returns the total of each figure, the change since the report before (`diffWithYesterday`, from when the reports were daily) and the date of the last report that has it, since the ministry stopped publishing some of them:

```json
{
  "data": {
    "cases": { "total": 11508309, "diffWithYesterday": 56633, "timestamp": "2022-03-29T00:00:00.000Z" },
    "hospitalized": { "total": 340130, "diffWithYesterday": 606, "timestamp": "2021-04-16T00:00:00.000Z" }
  }
}
```

## Where things live

- `server/src/apps/scraper/`: downloading and parsing the PDF reports.
- `server/src/apps/data-initializer/`: the regions and the first reports, loaded on the first run.
- `server/src/apps/api/`: the REST API.
- `frontend/src/components/routes/`: the dashboard's Today and Historical pages.
- `.github/workflows/`: CI, which builds both Docker images, and the Heroku deployment.

## License

[GNU General Public License v3.0](LICENSE)
