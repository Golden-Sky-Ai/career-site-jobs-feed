# Lever Postings API Example: Read a Company's Jobs as One Table

This guide shows how to get every open job a company lists on Lever as flat JSON rows, without writing your own Lever API client. You name the company (here, `lever:palantir`), run one Apify Actor, and get one row per job: title, team, location, remote flag, posted date, job text and the company's own apply link. Below are the exact input, calls in curl, Python and JavaScript, and real output from a run made on 5 December 2026.

## Why this way

Reading a Lever board yourself means finding the right endpoint for the company, paging through the results, cleaning the job text and dealing with any board that is down. If you later add companies that use Greenhouse or Ashby, you do it again in a different shape.

The Career Site Jobs Feed Actor does that part for you:

- You give it company names. `lever:palantir` means the Lever board for Palantir. The `lever:` prefix is optional, but it avoids a mix-up when two companies share a name. Companies on Lever's EU site use `lever-eu:`.
- Rows have the same fields for Lever, Greenhouse and Ashby, so the code you write for one company works for the others.
- Email addresses and phone numbers in job text are replaced with `[email removed]` and `[phone removed]`.
- You need no proxy, browser or job board key, only an Apify token.

## Steps

### 1. The input

This is the exact input used for the run shown below:

```json
{
  "companies": [
    "lever:palantir"
  ],
  "maxResults": 5
}
```

`maxResults` is the most jobs returned in one run, newest first. It is a cap, not a target. Other filters you can add are `keywords`, `excludeKeywords`, `locations`, `remoteOnly`, `minSalaryUsd` and `postedWithinDays` (default 30 days).

### 2. Call it with curl

This starts the run, waits for it to finish and returns the rows:

```bash
curl -X POST \
  "https://api.apify.com/v2/acts/goldensky_api~career-site-jobs-feed/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"companies": ["lever:palantir"], "maxResults": 5}'
```

### 3. Call it with Python (apify-client)

```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")

run = client.actor("goldensky_api/career-site-jobs-feed").call(
    run_input={"companies": ["lever:palantir"], "maxResults": 5}
)

for job in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(job["title"], "|", job["location"], "|", job["applyUrl"])
```

### 4. Call it with JavaScript (apify-client)

```javascript
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: 'YOUR_APIFY_TOKEN' });

const run = await client.actor('goldensky_api/career-site-jobs-feed').call({
  companies: ['lever:palantir'],
  maxResults: 5,
});

const { items } = await client.dataset(run.defaultDatasetId).listItems();
for (const job of items) {
  console.log(job.title, '|', job.location, '|', job.applyUrl);
}
```

Replace `YOUR_APIFY_TOKEN` with your own token and keep it out of code you share.

## What comes back

The run above asked for up to 5 jobs and returned 3, each as one row. These are three of the real rows, with the job text cut (`...`) to keep this page short:

```json
[
  {
    "id": "lever:palantir:58d70cd6-362a-42e8-bf89-3feb9025c0d3",
    "ats": "Lever",
    "companySlug": "palantir",
    "company": "Palantir",
    "title": "International Accounting Senior Manager",
    "department": null,
    "team": "Finance",
    "location": "Palo Alto, CA",
    "allLocations": ["Palo Alto, CA"],
    "remote": false,
    "workplaceType": "hybrid",
    "employmentType": "Full-time",
    "postedAt": "2026-12-01T20:11:55.469Z",
    "updatedAt": null,
    "url": "https://jobs.lever.co/palantir/58d70cd6-362a-42e8-bf89-3feb9025c0d3",
    "applyUrl": "https://jobs.lever.co/palantir/58d70cd6-362a-42e8-bf89-3feb9025c0d3/apply",
    "description": "A World-Changing Company ... The Role As an International Accounting Senior Manager, you will support the accounting and compliance for our international subsidiaries. ...",
    "attribution": "Source: Palantir career page (Lever). Original listing: https://jobs.lever.co/palantir/58d70cd6-362a-42e8-bf89-3feb9025c0d3",
    "scrapedAt": "2026-12-05T13:00:31.407Z"
  },
  {
    "id": "lever:palantir:9ba17f4a-9288-46ab-b89d-0fb1b863e2e1",
    "ats": "Lever",
    "companySlug": "palantir",
    "company": "Palantir",
    "title": "International Accounting Senior Manager",
    "team": "Finance",
    "location": "Washington, D.C.",
    "remote": false,
    "workplaceType": "hybrid",
    "employmentType": "Full-time",
    "postedAt": "2026-12-01T20:11:23.615Z",
    "url": "https://jobs.lever.co/palantir/9ba17f4a-9288-46ab-b89d-0fb1b863e2e1",
    "applyUrl": "https://jobs.lever.co/palantir/9ba17f4a-9288-46ab-b89d-0fb1b863e2e1/apply",
    "description": "A World-Changing Company ..."
  },
  {
    "id": "lever:palantir:834d0720-5de4-4b46-813b-34db3b751e5c",
    "ats": "Lever",
    "companySlug": "palantir",
    "company": "Palantir",
    "title": "International Accounting Senior Manager",
    "team": "Finance",
    "location": "New York, NY",
    "remote": false,
    "workplaceType": "hybrid",
    "employmentType": "Full-time",
    "postedAt": "2026-12-01T20:08:01.315Z",
    "url": "https://jobs.lever.co/palantir/834d0720-5de4-4b46-813b-34db3b751e5c",
    "applyUrl": "https://jobs.lever.co/palantir/834d0720-5de4-4b46-813b-34db3b751e5c/apply",
    "description": "A World-Changing Company ..."
  }
]
```

Rows two and three are shortened here; they carry the same fields as row one. All three are the same role posted in three cities, and `department` is `null` while `team` is `Finance`. Lever does not send the company's display name, so `company` is the board name made readable, and `companySlug` is the exact name used.

Keep `url` and `attribution` with each job if you show it anywhere. The job text is the employer's own.

## Cost

You pay only for jobs returned. The price is $3.00 per 1,000 jobs on the Free and Bronze plans, $2.60 on Silver and $2.20 on Gold.

- This run returned 3 jobs: 3 x $0.003 = **$0.009** at the Free and Bronze rate.
- A run that fills the `maxResults` cap of 5 would cost $0.015.
- 1,000 results cost **$3.00** (Free or Bronze), $2.60 (Silver) or $2.20 (Gold).

A company that is not found, a board that is down, and a run where no job matches your filters are all free. A run with no jobs ends as failed with a message saying why, so a pipeline does not mistake an empty table for success.

## Next

- **Watch a list of companies.** Run it each morning with `postedWithinDays: 1` and send new rows to Slack, a sheet or a CRM.
- **See what a company is building.** A company opening several roles in one team is hiring there. Use `keywords` and the `department` and `team` fields to see which.

[Run it on Apify](https://apify.com/goldensky_api/career-site-jobs-feed)
