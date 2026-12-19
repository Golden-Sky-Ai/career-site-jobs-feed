# Career Site Jobs Feed: Greenhouse, Lever, Ashby Jobs API

[![Run on Apify](https://apify.com/ext/run-on-apify.png)](https://apify.com/goldensky_api/career-site-jobs-feed)

Every open job on the career pages of the companies you name (Greenhouse, Lever, Ashby) in one clean table: salary, remote flag, posted date, original apply link. Failed and empty runs are free.

This repository is the full source of the [Career Site Jobs Feed: Greenhouse, Lever, Ashby Jobs API](https://apify.com/goldensky_api/career-site-jobs-feed) Actor on Apify. Run it there with nothing to install and pay
only for results, or run it yourself from this code.

## Quick start

Get an Apify API token (free account) and call the Actor. It returns the results as JSON.

**curl**
```bash
curl -X POST "https://api.apify.com/v2/acts/goldensky_api~career-site-jobs-feed/run-sync-get-dataset-items?token=$APIFY_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"companies": ["greenhouse:stripe", "ashby:ramp"], "maxResults": 50}'
```

**Python** (`pip install apify-client`)
```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")
run = client.actor("goldensky_api/career-site-jobs-feed").call(run_input={
  "companies": [
    "greenhouse:stripe",
    "ashby:ramp"
  ],
  "maxResults": 50
})
for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(item)
```

**JavaScript** (`npm install apify-client`)
```javascript
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: 'YOUR_APIFY_TOKEN' });
const run = await client.actor('goldensky_api/career-site-jobs-feed').call({
  "companies": [
    "greenhouse:stripe",
    "ashby:ramp"
  ],
  "maxResults": 50
});
const { items } = await client.dataset(run.defaultDatasetId).listItems();
console.log(items);
```

**n8n, Make, Zapier:** use Apify's own app with the action "Run Actor" and the Actor `goldensky_api/career-site-jobs-feed`.

**Run it yourself:** `npm install`, then `npx apify-cli run` with your input in `storage/key_value_stores/default/INPUT.json`.

---

## Guides

- [Ashby Jobs API: get open roles and salary for companies hiring on Ashby](guides/ashby-jobs-api.md)
- [Export Company Jobs to Google Sheets](guides/export-company-jobs-to-google-sheets.md)
- [Greenhouse Job Board API in Python](guides/greenhouse-job-board-api-python.md)
- [Lever Postings API Example: Read a Company's Jobs as One Table](guides/lever-postings-api-example.md)
- [Remote Jobs With Salary API: Filter Company Career Pages by Pay](guides/remote-jobs-with-salary-api.md)
- [Track New Job Postings at Companies](guides/track-new-job-postings-at-companies.md)

---

# Career Site Jobs Feed: Greenhouse, Lever, Ashby Jobs API

**Every open job on the career pages of the companies you name, in one clean table.** Give it company names (`stripe`, `palantir`, `ramp`) or career page addresses. It reads their Greenhouse, Lever and Ashby job boards and returns one row per job: title, department, places, remote flag, salary where the company lists one, posted date, the full job text and the company's own apply link. **Companies that are not found, boards that are down and runs with no matching jobs are free: you pay only for jobs returned.**

From $0.003 per job (volume tiers go down to $0.0022). No proxy, no browser, no AI model and no API key needed, so there are no hidden costs on top.

## What you get

- **Three career-site systems in one format.** Greenhouse, Lever and Ashby rows have the same fields, so one filter and one table work for every company.
- **You choose the companies.** Up to 200 per run. Paste a name, `greenhouse:stripe`, or an address like `https://jobs.lever.co/palantir`.
- **Filters that work on every row:** keywords (any of), words to leave out, places, remote only, lowest yearly salary in USD (hourly and monthly pay are converted), posted within N days (up to 365).
- **Salary where the company publishes it,** with currency and period (Ashby and Lever publish it on many jobs, Greenhouse on some).
- **One row per job, newest first,** each with `url` (the company's own listing), `applyUrl`, and a ready-made `attribution` line.
- **Contact details removed.** Email addresses and phone numbers inside job text are replaced with `[email removed]` and `[phone removed]`.
- **A run summary** (`SUMMARY` in the key-value store): for every company, which system answered, how many jobs were read and how many matched.

## Price (checked 2026-11-24)

| Actor | Price per 1,000 jobs | Coverage |
|---|---|---|
| fantastic-jobs/career-site-job-listing-api | $12.00 | huge database of career sites |
| jobo.world/ats-jobs-api | $4.00 | career-site jobs |
| memo23/career-site-ats-jobs-api | $4.00 + $0.03 per run | Greenhouse, Lever, Ashby |
| **This Actor** | **$3.00** (Free/Bronze), $2.60 Silver, $2.20 Gold | **companies you name: Greenhouse, Lever, Ashby** |
| yugenox/ats-jobs-search | $2.00 | Greenhouse, Lever, Ashby |
| bovi/greenhouse-lever-ashby-job-scraper | $1.50 | Greenhouse, Lever, Ashby |

Prices are read from each Actor's Store page and change; check before you compare. Cheaper Actors exist. What you pay extra for here: failed and empty runs cost nothing, salary and remote are one format across all three systems, contact details are stripped, and every row keeps the company's own listing link.

## Failed runs are free

You are charged for a job only when it is returned. These are always free: a company that does not exist on any of the three systems, a board that is down or rate limiting, a board that shows a bot check (it is reported as `blocked`; we never work around it), a board that sends broken data, and a run where no job matches your filters. A run with no jobs ends as **failed** with a message saying why, so a pipeline never mistakes an empty table for success.

## Input

| Field | What it does |
|---|---|
| `companies` | Required. Names, `system:name` or career page addresses. A plain name is tried on Greenhouse, Lever and Ashby, so add the prefix (`greenhouse:`, `lever:`, `lever-eu:`, `ashby:`) when two different companies could share a name. |
| `keywords` | Keep jobs mentioning any of these in the title, department, team or job text (whole words). |
| `excludeKeywords` | Drop jobs with any of these in the title, department or team. |
| `locations` | Keep jobs where any of the job's locations contains one of these. |
| `remoteOnly` | Only jobs marked remote (Greenhouse: only jobs with Remote in the location). |
| `minSalaryUsd` | Lowest yearly salary in dollars. Jobs without a listed dollar salary are dropped when this is above 0. |
| `postedWithinDays` | 1 to 365 days (default 30). |
| `maxResults` | Most jobs per run, newest first (default 50). |
| `includeDescription` | Full job text as plain text (default on). |

```json
{ "companies": ["greenhouse:stripe", "lever:palantir", "ashby:ramp"], "keywords": ["data", "analyst"], "remoteOnly": true, "postedWithinDays": 14 }
```

## Output (one row per job)

```json
{
  "id": "ashby:ramp:b5bd9c30-4bc3-435e-aec1-43405474d317",
  "ats": "Ashby",
  "company": "Ramp",
  "companySlug": "ramp",
  "title": "Associate, GTM Finance",
  "department": "Finance",
  "team": "Strategic Finance",
  "location": "New York, NY (HQ)",
  "allLocations": ["New York, NY (HQ)", "San Francisco, CA"],
  "remote": true,
  "workplaceType": "hybrid",
  "employmentType": "FullTime",
  "salaryMin": 140000,
  "salaryMax": 190000,
  "salaryCurrency": "USD",
  "salaryPeriod": "yearly",
  "postedAt": "2026-11-23T18:02:43.597Z",
  "url": "https://jobs.ashbyhq.com/ramp/b5bd9c30-4bc3-435e-aec1-43405474d317",
  "applyUrl": "https://jobs.ashbyhq.com/ramp/b5bd9c30-4bc3-435e-aec1-43405474d317/application",
  "attribution": "Source: Ramp career page (Ashby). Original listing: https://jobs.ashbyhq.com/ramp/b5bd9c30-4bc3-435e-aec1-43405474d317",
  "description": "…"
}
```

## Use it with AI agents and automation (MCP)

This Actor is built to be called by an agent. Give it a plain input and read the rows:

- **Tool use:** run it each morning with `postedWithinDays: 1` for a watch list of companies and send new rows to Slack, a sheet or a CRM.
- **Agent prompt:** "List jobs posted this week at `<company>` and `<company>` in `<place>` that pay at least `<amount>`, with the apply link." Map that to `companies`, `postedWithinDays`, `locations` and `minSalaryUsd`.
- **Sales and recruiting signals:** a company opening five sales roles is hiring; use `keywords` and `department` to see what it is building.
- Via the Apify MCP server, call this Actor by name and read the dataset. Rows are flat JSON, with `url` and `attribution` ready to show.

## Using the data

The three systems publish these boards as public job feeds: Greenhouse documents its board data as publicly available, Lever says its published postings may be scraped by third parties, and Ashby offers a public posting API. Job text is the employer's own text, so keep the company name and the original listing link (`url`, `attribution`) with each job if you show them, and do not present the text as your own. Lever's career pages send an `ai-train=no` signal, so treat the rows as not licensed for training AI models. We read only the boards you name, at most one request a second per system, with no account or key.

## Limits

- Three systems: Greenhouse, Lever (including its EU site) and Ashby. Workday, SmartRecruiters and other systems are not read.
- Company names are not looked up for you: use the name from the company's own career page address.
- Greenhouse does not mark remote jobs; `remote` is `true` only when the location says Remote, otherwise `null`. Salary is returned only where the company publishes one, and a salary above $3 million a year is treated as a typo and returned as none.
- Lever and Ashby do not send the company's display name, so `company` is the career page name made readable (`ramp` becomes Ramp). `companySlug` is the exact name used.
- Email addresses and phone numbers are removed from job text. Names of recruiters or hiring managers written in the text cannot be detected and are left as the company wrote them.
- A feed of open jobs, not an archive: closed jobs disappear from the boards.

Questions or a system you want added? Open an issue on the Actor page.
