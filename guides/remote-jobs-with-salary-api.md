# Remote Jobs With Salary API: Filter Company Career Pages by Pay

You can get remote jobs with a listed salary straight from company career pages, as plain JSON, with one API call. This guide uses the Career Site Jobs Feed Actor on Apify. You name the companies, it reads their Greenhouse, Lever and Ashby job boards, keeps remote roles, and can drop any job below a yearly dollar salary you set. Hourly and monthly pay is converted to yearly USD for that filter.

## Why this way

Job boards that resell listings often hide the salary or mix formats. Career pages are the source, and three systems (Greenhouse, Lever and Ashby) cover a lot of tech and finance companies. This Actor puts all three in one row format, so one filter works for every company.

Each row also keeps the company's own listing link (`url`, `applyUrl`) and an `attribution` line. No proxy, browser or API key from the job sites is needed. You only need an Apify token.

Two limits to know before you rely on salary:

- Salary appears only where the company publishes it. Ashby and Lever publish it on many jobs, Greenhouse on some.
- When `minSalaryUsd` is above 0, jobs with no listed dollar salary are dropped.

## Steps

### 1. The input

This is the exact input used for the run shown below:

```json
{
  "companies": [
    "ashby:ramp",
    "greenhouse:stripe"
  ],
  "remoteOnly": true,
  "maxResults": 5
}
```

The `ashby:` and `greenhouse:` prefixes say which system to read. A plain name is tried on all three. This run did not set a salary floor. To add one, put `"minSalaryUsd": 150000` in the same object. Only remote jobs paying at least $150,000 a year are then returned.

### 2. Call it with curl

```bash
curl -X POST "https://api.apify.com/v2/acts/goldensky_api~career-site-jobs-feed/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"companies":["ashby:ramp","greenhouse:stripe"],"remoteOnly":true,"maxResults":5}'
```

### 3. Call it with Python

```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")
run = client.actor("goldensky_api/career-site-jobs-feed").call(run_input={
    "companies": ["ashby:ramp", "greenhouse:stripe"],
    "remoteOnly": True,
    "maxResults": 5,
})
for job in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(job["company"], job["title"], job.get("salaryMin"), job.get("salaryMax"))
```

### 4. Call it with JavaScript

```javascript
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: 'YOUR_APIFY_TOKEN' });
const run = await client.actor('goldensky_api/career-site-jobs-feed').call({
  companies: ['ashby:ramp', 'greenhouse:stripe'],
  remoteOnly: true,
  maxResults: 5,
});
const { items } = await client.dataset(run.defaultDatasetId).listItems();
for (const job of items) console.log(job.company, job.title, job.salaryMin, job.salaryMax);
```

## What comes back

The run returned three jobs, newest first. Below they are trimmed: some fields are left out and long text is cut with `...`.

```json
[
  {
    "company": "Ramp",
    "title": "Senior Strategic Events Manager",
    "department": "Marketing",
    "location": "New York, NY (HQ)",
    "remote": true,
    "workplaceType": "hybrid",
    "salaryMin": 119000,
    "salaryMax": 181000,
    "salaryCurrency": "USD",
    "salaryPeriod": "yearly",
    "postedAt": "2026-12-16T00:51:15.603Z",
    "url": "https://jobs.ashbyhq.com/ramp/164c8051-fe1b-456a-9ca2-bfb201b34cd5",
    "description": "ABOUT RAMP\n\nRamp is building the smart infrastructure for finance teams, ..."
  },
  {
    "company": "Stripe",
    "title": "Specialist Solutions Architect, Money Management",
    "department": "1154 Specialized Solutions Architecture",
    "location": "NYC, SF, Chi, Remote",
    "remote": true,
    "workplaceType": null,
    "postedAt": "2026-12-15T15:18:45.000Z",
    "url": "https://stripe.com/jobs/search?gh_jid=8467496",
    "description": "Who we are\n\nAbout Stripe\n\nAt Stripe, you have an unprecedented opportunity ..."
  },
  {
    "company": "Ramp",
    "title": "Software Engineer, Tech Lead Manager, Card Platform",
    "department": "Engineering",
    "location": "New York, NY (HQ)",
    "remote": true,
    "workplaceType": "hybrid",
    "salaryMin": 280000,
    "salaryMax": 385000,
    "salaryCurrency": "USD",
    "salaryPeriod": "yearly",
    "postedAt": "2026-12-14T19:48:52.214Z",
    "url": "https://jobs.ashbyhq.com/ramp/fd7189e2-dd3d-49af-a98a-7869a91f0bb1",
    "description": "ABOUT RAMP\n\nRamp is building the smart infrastructure for finance teams, ..."
  }
]
```

Two things this sample shows:

- The Stripe job has no salary fields at all. Stripe publishes no salary on that listing, so with `minSalaryUsd` set it would be dropped.
- Both Ramp jobs have `remote: true` and `workplaceType: "hybrid"`. If you want fully remote roles, check `workplaceType` and `allLocations` as well as `remote`.

Every row also carries `applyUrl` and an `attribution` line, which were left out above to save space.

## Cost

The price is $0.003 per job returned on the Free and Bronze plans (volume tiers go down to $0.0022). Failed runs, unknown companies and runs with no matching jobs are free.

- This run returned 3 jobs: 3 x $0.003 = $0.009.
- 1,000 results: $3.00 on Free or Bronze, $2.60 on Silver, $2.20 on Gold.

## Next

- Run it every morning with `postedWithinDays: 1` for a watch list of companies, and send the new rows to Slack, a sheet or a CRM.
- Add `keywords` such as `"data"` or `"analyst"`, or `locations`, to narrow the same salary filter to one kind of role or one place.

[Run it on Apify](https://apify.com/goldensky_api/career-site-jobs-feed)
