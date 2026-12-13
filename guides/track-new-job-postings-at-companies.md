# Track New Job Postings at Companies

You give a list of companies, and a daily run returns the jobs each one has opened since yesterday. Each row has the title, department, places, posted date, the full job text and the company's own apply link. It reads the public Greenhouse, Lever and Ashby job boards, so you do not need a browser, a proxy or an API key for the boards themselves.

## Why this way

Checking a dozen career pages by hand every morning does not last. A job alert on one site covers only the companies that site lists, and each career system lays out its data differently.

This Actor reads Greenhouse, Lever and Ashby and returns the same fields for all three, so one filter and one table work for every company on your list. Set `postedWithinDays` to 1 and run it once a day, and each run returns only the roles posted in the last day. Send those rows to Slack, a sheet or a CRM.

Two details that matter for a daily job:

- A plain company name is tried on all three systems. Add a prefix (`greenhouse:`, `lever:`, `lever-eu:`, `ashby:`) when two companies could share a name.
- A run with no matching jobs ends as failed, with a message saying why, and costs nothing. A quiet day is therefore not mistaken for a successful empty table. Handle that status in your scheduler.

## Steps

### 1. Write the input

This is the input used for the sample below. For the daily watch, change `postedWithinDays` to `1` and raise `maxResults` to fit your list.

```json
{
  "companies": [
    "greenhouse:stripe",
    "ashby:ramp",
    "lever:palantir"
  ],
  "postedWithinDays": 7,
  "maxResults": 5
}
```

Use the name from the company's own career page address. Names are not looked up for you. You can name up to 200 companies per run.

### 2. Run it with curl

```bash
curl -X POST "https://api.apify.com/v2/acts/goldensky_api~career-site-jobs-feed/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "companies": ["greenhouse:stripe", "ashby:ramp", "lever:palantir"],
    "postedWithinDays": 7,
    "maxResults": 5
  }'
```

### 3. Run it with Python

```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")

run = client.actor("goldensky_api/career-site-jobs-feed").call(run_input={
    "companies": ["greenhouse:stripe", "ashby:ramp", "lever:palantir"],
    "postedWithinDays": 7,
    "maxResults": 5,
})

for job in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(job["company"], job["title"], job["postedAt"], job["applyUrl"])
```

### 4. Run it with JavaScript

```javascript
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: 'YOUR_APIFY_TOKEN' });

const run = await client.actor('goldensky_api/career-site-jobs-feed').call({
  companies: ['greenhouse:stripe', 'ashby:ramp', 'lever:palantir'],
  postedWithinDays: 7,
  maxResults: 5,
});

const { items } = await client.dataset(run.defaultDatasetId).listItems();
for (const job of items) {
  console.log(job.company, job.title, job.postedAt, job.applyUrl);
}
```

### 5. Schedule it

Run the same call once a day with `postedWithinDays` set to 1, from a scheduler, a cron job or an Apify schedule. Rows come back newest first, so the top of the table is what opened most recently.

## What comes back

The sample run returned three rows, all from Stripe. Fields are flat JSON. Here are two rows, with the long `description` cut:

```json
[
  {
    "id": "greenhouse:stripe:8240576",
    "ats": "Greenhouse",
    "companySlug": "stripe",
    "company": "Stripe",
    "title": "Social Media Lead",
    "department": "2413 Communications",
    "team": null,
    "location": "SF",
    "allLocations": ["SF", "US"],
    "remote": null,
    "workplaceType": null,
    "employmentType": null,
    "postedAt": "2026-12-12T04:55:26.000Z",
    "updatedAt": "2026-12-12T04:55:26.000Z",
    "url": "https://stripe.com/jobs/search?gh_jid=8240576",
    "applyUrl": "https://stripe.com/jobs/search?gh_jid=8240576",
    "description": "Who we are\n\nAbout Stripe\n\nStripe is a financial infrastructure platform for businesses. ...",
    "attribution": "Source: Stripe career page (Greenhouse). Original listing: https://stripe.com/jobs/search?gh_jid=8240576",
    "scrapedAt": "2026-12-13T04:00:44.579Z"
  },
  {
    "id": "greenhouse:stripe:8248499",
    "ats": "Greenhouse",
    "companySlug": "stripe",
    "company": "Stripe",
    "title": "Risk Partnerships Manager",
    "department": "6483 Risk Partnerships",
    "team": null,
    "location": "Singapore",
    "allLocations": ["Singapore", "Singapore Locations"],
    "remote": null,
    "workplaceType": null,
    "employmentType": null,
    "postedAt": "2026-12-11T23:37:07.000Z",
    "updatedAt": "2026-12-11T23:37:07.000Z",
    "url": "https://stripe.com/jobs/search?gh_jid=8248499",
    "applyUrl": "https://stripe.com/jobs/search?gh_jid=8248499",
    "description": "Who we are\n\nAbout Stripe\n\nStripe is a financial infrastructure platform for businesses. ...",
    "attribution": "Source: Stripe career page (Greenhouse). Original listing: https://stripe.com/jobs/search?gh_jid=8248499",
    "scrapedAt": "2026-12-13T04:00:44.579Z"
  }
]
```

Some fields are `null` here because Greenhouse does not mark remote jobs: `remote` is `true` only when the location says Remote. Salary is returned only where the company publishes one, and these rows carry none. Keep `url` and `attribution` with each job if you show it, since the job text is the employer's own.

## Cost

You pay only for jobs returned. The price starts at $0.003 per job on the Free and Bronze plans, and drops to $0.0026 on Silver and $0.0022 on Gold.

- **This run:** 3 jobs came back, so 3 x $0.003 = $0.009. With `maxResults` at 5, no run can cost more than $0.015.
- **1,000 results:** $3.00 on Free or Bronze, $2.60 on Silver, $2.20 on Gold.

A company that is not found, a board that is down and a run with no matching jobs are all free.

## Next

- Add `keywords` (for example `"data"`, `"analyst"`), `locations` or `remoteOnly` to the same daily input, so the watch list returns only the roles you care about.
- Use the same feed as a sales or recruiting signal: a company opening five sales roles is hiring, and `department` and `keywords` show what it is building.

[Run it on Apify](https://apify.com/goldensky_api/career-site-jobs-feed)
