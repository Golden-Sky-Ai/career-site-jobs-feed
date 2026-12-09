# Ashby Jobs API: get open roles and salary for companies hiring on Ashby

You name a company that hires through Ashby, and you get back one row for every open job: title, department, team, locations, remote flag, salary where the company publishes it, posted date, the full job text and the company's own apply link. No browser, no proxy and no API key are needed. This guide pulls the open roles at Ramp and shows the exact call in curl, Python and JavaScript.

## Why this way

Ashby offers a public posting API, but each company is a separate board, and you still have to clean the output yourself. The Actor `goldensky_api/career-site-jobs-feed` does that work for you:

- Rows have the same fields whether the company uses Ashby, Greenhouse or Lever, so one filter and one table cover all three.
- Salary comes back as numbers with a currency and a period (`salaryMin`, `salaryMax`, `salaryCurrency`, `salaryPeriod`), where the company lists one. Hourly and monthly pay are converted when you filter with `minSalaryUsd`.
- Every row keeps the company's own listing link (`url`, `applyUrl`) and a ready-made `attribution` line.
- Email addresses and phone numbers inside job text are replaced with `[email removed]` and `[phone removed]`.

## Steps

The company name is the one in the career page address. For `https://jobs.ashbyhq.com/ramp` it is `ramp`. Add the `ashby:` prefix so the Actor does not try Greenhouse and Lever too.

Input:

```json
{
  "companies": [
    "ashby:ramp"
  ],
  "maxResults": 5
}
```

`maxResults` is the most jobs per run, newest first. The default is 50.

### curl

```bash
curl -X POST "https://api.apify.com/v2/acts/goldensky_api~career-site-jobs-feed/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"companies": ["ashby:ramp"], "maxResults": 5}'
```

### Python

```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")

run = client.actor("goldensky_api/career-site-jobs-feed").call(
    run_input={"companies": ["ashby:ramp"], "maxResults": 5}
)

for job in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(job["title"], job["salaryMin"], job["salaryMax"], job["url"])
```

### JavaScript

```javascript
import { ApifyClient } from "apify-client";

const client = new ApifyClient({ token: "YOUR_APIFY_TOKEN" });

const run = await client.actor("goldensky_api/career-site-jobs-feed").call({
  companies: ["ashby:ramp"],
  maxResults: 5,
});

const { items } = await client.dataset(run.defaultDatasetId).listItems();
for (const job of items) {
  console.log(job.title, job.salaryMin, job.salaryMax, job.url);
}
```

To narrow the list, add `keywords`, `excludeKeywords`, `locations`, `remoteOnly`, `minSalaryUsd` or `postedWithinDays` (1 to 365, default 30) to the same input.

## What comes back

A run made on 2026-12-09 for the input above gave these rows (three shown, job text cut with `...`):

```json
[
  {
    "id": "ashby:ramp:a28ae194-7b53-40b6-be8d-bd2c63859465",
    "ats": "Ashby",
    "companySlug": "ramp",
    "company": "Ramp",
    "title": "Solutions Consultant, Stack",
    "department": "Sales",
    "team": "SC - Frontier",
    "location": "New York, NY (HQ)",
    "allLocations": ["New York, NY (HQ)", "San Francisco, CA"],
    "remote": true,
    "workplaceType": "hybrid",
    "employmentType": "FullTime",
    "salaryMin": 161000,
    "salaryMax": 246000,
    "salaryCurrency": "USD",
    "salaryPeriod": "yearly",
    "postedAt": "2026-12-08T23:04:11.677Z",
    "updatedAt": null,
    "url": "https://jobs.ashbyhq.com/ramp/a28ae194-7b53-40b6-be8d-bd2c63859465",
    "applyUrl": "https://jobs.ashbyhq.com/ramp/a28ae194-7b53-40b6-be8d-bd2c63859465/application",
    "description": "ABOUT RAMP\n\nRamp is building the smart infrastructure for finance teams, ...",
    "attribution": "Source: Ramp career page (Ashby). Original listing: https://jobs.ashbyhq.com/ramp/a28ae194-7b53-40b6-be8d-bd2c63859465",
    "scrapedAt": "2026-12-09T04:00:39.242Z"
  },
  {
    "id": "ashby:ramp:822faa12-5483-4b4a-8b93-786a5733dbcf",
    "ats": "Ashby",
    "companySlug": "ramp",
    "company": "Ramp",
    "title": "Associate Channel Partner Manager | Accounting",
    "department": "Sales",
    "team": "Channel Sales",
    "location": "New York, NY (HQ)",
    "allLocations": ["New York, NY (HQ)", "Remote (US or Canada)", "San Francisco, CA"],
    "remote": true,
    "workplaceType": "hybrid",
    "employmentType": "FullTime",
    "salaryMin": 131000,
    "salaryMax": 145000,
    "salaryCurrency": "USD",
    "salaryPeriod": "yearly",
    "postedAt": "2026-12-08T22:50:10.223Z",
    "url": "https://jobs.ashbyhq.com/ramp/822faa12-5483-4b4a-8b93-786a5733dbcf",
    "description": "ABOUT RAMP\n\nRamp is building the smart infrastructure for finance teams, ..."
  },
  {
    "id": "ashby:ramp:20e8c294-5cbb-45b4-ad1d-61adb804c516",
    "ats": "Ashby",
    "companySlug": "ramp",
    "company": "Ramp",
    "title": "Program Manager, Fraud Operations",
    "department": "Risk",
    "team": "Risk Operations",
    "location": "Remote (US)",
    "allLocations": ["Remote (US)", "Remote (US or Canada)"],
    "remote": true,
    "workplaceType": "remote",
    "employmentType": "FullTime",
    "salaryMin": 155000,
    "salaryMax": 236000,
    "salaryCurrency": "USD",
    "salaryPeriod": "yearly",
    "postedAt": "2026-12-08T21:59:39.354Z",
    "url": "https://jobs.ashbyhq.com/ramp/20e8c294-5cbb-45b4-ad1d-61adb804c516",
    "description": "ABOUT RAMP\n\nRamp is building the smart infrastructure for finance teams, ..."
  }
]
```

The second and third rows are trimmed further: `updatedAt`, `applyUrl`, `attribution` and `scrapedAt` are present on every row but left out here to save space.

Salary is only returned where the company publishes one. Ashby and Lever publish it on many jobs. A job with no listed salary has no salary values, and a salary above $3 million a year is treated as a typo and returned as none.

## Cost

The price is $0.003 per job returned on the Free and Bronze plans, $0.0026 on Silver and $0.0022 on Gold.

- This run asked for at most 5 jobs, so it costs at most 5 x $0.003 = $0.015.
- 1,000 jobs cost $3.00 on Free or Bronze, $2.60 on Silver and $2.20 on Gold.

You pay only for jobs returned. A company that is not found, a board that is down and a run where nothing matches your filters are free. A run with no jobs ends as failed with a message saying why, so a pipeline never mistakes an empty table for success.

## Next

- **Watch a list of companies.** Run it each morning with `postedWithinDays: 1` and a list of `ashby:` names, then send new rows to Slack, a sheet or a CRM.
- **Salary-first search.** Set `minSalaryUsd` and `locations` to list only jobs that pay at least a given yearly amount in a given place. Jobs without a listed dollar salary are dropped once `minSalaryUsd` is above 0.

Job text is the employer's own text, so keep the company name and the original listing link with each job if you show them.

[Run it on Apify](https://apify.com/goldensky_api/career-site-jobs-feed)
