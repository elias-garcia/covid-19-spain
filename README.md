# COVID-19 Spain

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/dashboard-dark.png">
  <source media="(prefers-color-scheme: light)" srcset=".github/readme/dashboard-light.png">
  <img src=".github/readme/dashboard-light.png" alt="The dashboard for 15 April 2020: total cases, hospitalized, in ICU, deaths and recovered, each with the change since the day before, and a map of Spain shaded by cases in each autonomous community." width="840">
</picture>

A REST API and a dashboard with the COVID-19 figures for each of Spain's autonomous communities, taken straight from the daily PDF reports of the Ministry of Health.

I built it in the first weeks of the pandemic, in March and April 2020. Spain only published the figures as PDFs, and the media showed a few national charts. This project reads every report, turns it into structured data and exposes it through an API, so anyone can filter by region and date and draw their own charts. The dashboard is one of those charts.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/historical-dark.png">
  <source media="(prefers-color-scheme: light)" srcset=".github/readme/historical-light.png">
  <img src=".github/readme/historical-light.png" alt="The Historical page: confirmed cases over time in Madrid, Cataluña, Andalucía, País Vasco, Comunidad Valenciana and Galicia, from February to April 2020." width="840">
</picture>

## How it works

1. **Seed.** On the first run, the server loads the regions and the first reports, which ship with the repo.
2. **Scrape.** A scraper downloads the next daily report from the ministry's website, extracts its text with `pdf-parse` and parses the table with the figures for each region. On the first run it catches up with every report published so far, and after that a cron job checks for a new one every hour.
3. **Validate and store.** Each report is validated and saved in MongoDB. The reports changed format often, so a value that a report doesn't include is stored as `null`.
4. **Serve.** An Express API returns the reports, filtered by date range and region, and the latest totals with the change since the day before.
5. **Show.** A React dashboard shows today's totals and a map by region, and a Historical page compares regions over time.

The figures for each region:

- **Cases**: confirmed cases.
- **Deaths**: deaths from COVID-19.
- **Hospitalized**: people in hospital.
- **ICU**: people in intensive care.
- **Recovered**: people who recovered.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/hospitalized-dark.png">
  <source media="(prefers-color-scheme: light)" srcset=".github/readme/hospitalized-light.png">
  <img src=".github/readme/hospitalized-light.png" alt="People in hospital by region, from March to April 2020: Madrid peaks in early April and falls, while Cataluña keeps rising." width="840">
</picture>

## Status

The hosted dashboard and API ran on Heroku's free plan and are no longer online. The code still installs, builds and runs on Node 22, but two things have changed since 2020:

- **The reports moved.** The ministry now serves them from `.../alertasActual/nCov/documentos/` instead of `.../alertasActual/nCov-China/documentos/`, so the scraper's path in `server/src/apps/scraper/application/get-pdf-report.ts` needs that one change.
- **The format changed.** With that change, the scraper parses every report up to number 76, from 15 April 2020. Report 77 added a fifth column to the table, which the parser doesn't handle yet.

The screenshots show the data the project parses today: from February to 15 April 2020.

## Running it locally

### With Docker

1. Copy `server/.env.template` to `server/.env`.
2. Run:

   ```shell
   # development, with hot reload
   docker-compose -f docker-compose.yml -f docker-compose.dev.yml up --build

   # production
   docker-compose -f docker-compose.yml -f docker-compose.prod.yml up --build
   ```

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

Returns the totals from the latest report and the change since the one before.

## Where things live

- `server/src/apps/scraper/`: downloading and parsing the PDF reports.
- `server/src/apps/data-initializer/`: the regions and the first reports, loaded on the first run.
- `server/src/apps/api/`: the REST API.
- `frontend/src/components/routes/`: the dashboard's Today and Historical pages.
- `.github/workflows/`: CI, which builds both Docker images, and the Heroku deployment.

## License

[GNU General Public License v3.0](LICENSE)
