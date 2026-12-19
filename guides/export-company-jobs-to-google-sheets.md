# Export Company Jobs to Google Sheets

You name the companies, and you get one row per open job: title, department, location, salary where the company lists one, posted date, the full job text and the company's own apply link. This guide shows how to pull those rows with the Career Site Jobs Feed Actor and load them into a Google Sheet, either through Apify's Google Sheets integration or by exporting the dataset as a CSV and importing it.

## Why this way

Most company career pages sit on one of three systems: Greenhouse, Lever or Ashby. Each has its own format, so copying jobs by hand from five companies gives you five different layouts. This Actor reads all three and returns the same fields for every row, so one sheet with one set of columns works for every company you add.

You choose the companies, so the sheet only holds employers you care about. You can paste a plain name, a name with a system prefix such as `greenhouse:airbnb`, or a career page address. Runs that find nothing cost nothing, and you pay only for jobs returned. No proxy, browser or API key is needed beyond your Apify token.

## Steps

### 1. The input

This is the exact input used for the sample in this guide:

```json
{
  "companies": [
    "greenhouse:airbnb"
  ],
  "maxResults": 5
}
```

`companies` is the only required field. `maxResults` caps the number of jobs per run, newest first. The default for `postedWithinDays` is 30, and `includeDescription` is on by default. If your sheet gets heavy, set `includeDescription` to `false` to drop the long job text.

### 2. Call it with curl

This runs the Actor and returns the rows in one request:

```bash
curl -X POST "https://api.apify.com/v2/acts/goldensky_api~career-site-jobs-feed/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"companies": ["greenhouse:airbnb"], "maxResults": 5}'
```

### 3. Call it with Python

```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")

run = client.actor("goldensky_api/career-site-jobs-feed").call(
    run_input={"companies": ["greenhouse:airbnb"], "maxResults": 5}
)

for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(item["company"], item["title"], item["location"])
```

### 4. Call it with JavaScript

```javascript
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: 'YOUR_APIFY_TOKEN' });

const run = await client.actor('goldensky_api/career-site-jobs-feed').call({
  companies: ['greenhouse:airbnb'],
  maxResults: 5,
});

const { items } = await client.dataset(run.defaultDatasetId).listItems();
for (const item of items) {
  console.log(item.company, item.title, item.location);
}
```

### 5. Get the rows into the sheet

Two routes:

- **CSV export.** When the run finishes, open its dataset in the Apify Console and export it as CSV. In Google Sheets, use File, Import, Upload. Good for a one-off pull.
- **Google Sheets integration.** Connect the Actor's runs to a sheet through Apify's Google Sheets integration so each finished run adds its rows. Good for a weekly refresh. Set `postedWithinDays` to a small number so each run brings only new jobs.

One column to watch: `allLocations` is a list, so it may need turning into plain text in your sheet.

## What comes back

The sample run returned 3 jobs, all from Airbnb's Greenhouse board. Two of them are shown below, with the long `description` cut:

```json
[
  {
    "id": "greenhouse:airbnb:8502033",
    "ats": "Greenhouse",
    "companySlug": "airbnb",
    "company": "Airbnb",
    "title": "Market Manager, Hotels",
    "department": "Geos",
    "team": null,
    "location": "Mexico City, Mexico",
    "allLocations": ["Mexico City, Mexico", "Mexico City, Distrito Federal, Mexico"],
    "remote": null,
    "workplaceType": null,
    "employmentType": null,
    "salaryMin": 60000,
    "salaryMax": 75000,
    "salaryCurrency": "MXN",
    "salaryPeriod": "yearly",
    "postedAt": "2026-12-18T21:48:07.000Z",
    "updatedAt": "2026-12-18T21:48:07.000Z",
    "url": "https://careers.airbnb.com/positions/8502033?gh_jid=8502033",
    "applyUrl": "https://careers.airbnb.com/positions/8502033?gh_jid=8502033",
    "description": "Airbnb was born in 2007 when two hosts welcomed three guests to their San Francisco home, ...",
    "attribution": "Source: Airbnb career page (Greenhouse). Original listing: https://careers.airbnb.com/positions/8502033?gh_jid=8502033",
    "scrapedAt": "2026-12-19T04:00:38.490Z"
  },
  {
    "id": "greenhouse:airbnb:8501993",
    "ats": "Greenhouse",
    "companySlug": "airbnb",
    "company": "Airbnb",
    "title": "Market Manager",
    "department": "Geos",
    "team": null,
    "location": "Sao Paulo, Brazil",
    "allLocations": ["Sao Paulo, Brazil", "São Paulo, Brazil"],
    "remote": null,
    "workplaceType": null,
    "employmentType": null,
    "salaryMin": 14000,
    "salaryMax": 17500,
    "salaryCurrency": "BRL",
    "salaryPeriod": "yearly",
    "postedAt": "2026-12-18T21:43:07.000Z",
    "updatedAt": "2026-12-18T21:43:07.000Z",
    "url": "https://careers.airbnb.com/positions/8501993?gh_jid=8501993",
    "applyUrl": "https://careers.airbnb.com/positions/8501993?gh_jid=8501993",
    "description": "Airbnb was born in 2007 when two hosts welcomed three guests to their San Francisco home, ...",
    "attribution": "Source: Airbnb career page (Greenhouse). Original listing: https://careers.airbnb.com/positions/8501993?gh_jid=8501993",
    "scrapedAt": "2026-12-19T04:00:38.490Z"
  }
]
```

Things to know when reading the rows:

- `remote`, `workplaceType` and `employmentType` are `null` here. On Greenhouse, `remote` is `true` only when the location says Remote.
- Salary is returned only where the company publishes one, and the currency varies. Here it is MXN and BRL, not USD.
- Keep `url` and `attribution` in your sheet. They carry the company name and the original listing link.

## Cost

The price is $0.003 per job on the Free and Bronze tiers, $0.0026 on Silver and $0.0022 on Gold. You pay only for jobs returned.

- **This run:** 3 jobs returned, so 3 x $0.003 = $0.009. Even a full 5 would be $0.015.
- **1,000 jobs:** $3.00 on Free or Bronze, $2.60 on Silver, $2.20 on Gold.

A company that is not found, a board that is down, or a run with no matching jobs costs nothing.

## Next

- **A daily new-jobs sheet.** Run it each morning with `postedWithinDays: 1` for a watch list of up to 200 companies, and send the new rows to your sheet.
- **A filtered shortlist.** Add `keywords`, `locations`, `remoteOnly` or `minSalaryUsd` so only matching jobs reach the sheet. A hiring signal such as five open sales roles at one company shows up quickly when you filter by `department`.

[Run it on Apify](https://apify.com/goldensky_api/career-site-jobs-feed)
