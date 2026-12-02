# Greenhouse Job Board API in Python

You can pull every open job from companies that hire on Greenhouse into Python with one call. You name the companies, and you get back one row per job: title, department, locations, remote flag, salary where the company lists one, posted date, the full job text and the company's own apply link. The same rows work for Lever and Ashby boards, so you can add those later without changing your code.

## Why this way

Greenhouse boards are public, but each company's board is its own feed, and the fields differ from company to company. If you call them yourself you write the loop, the paging, the salary parsing and the cleanup for each one.

This Actor does that work and returns one flat format. It needs no proxy, browser or API key, only your Apify token. You pay only for jobs it returns. A company that is not found, a board that is down, or a run with no matching jobs costs nothing.

## Steps

### 1. The input

This is the exact input used for the sample below:

```json
{
  "companies": [
    "greenhouse:stripe",
    "greenhouse:airbnb"
  ],
  "maxResults": 5
}
```

The `greenhouse:` prefix tells the Actor which system to read. Use the name from the company's own career page address. `maxResults` caps the run at the newest jobs first. Filters such as `keywords`, `locations`, `remoteOnly`, `minSalaryUsd` and `postedWithinDays` are optional.

### 2. curl

```bash
curl -X POST "https://api.apify.com/v2/acts/goldensky_api~career-site-jobs-feed/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"companies": ["greenhouse:stripe", "greenhouse:airbnb"], "maxResults": 5}'
```

### 3. Python (apify-client)

```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")

run = client.actor("goldensky_api/career-site-jobs-feed").call(run_input={
    "companies": ["greenhouse:stripe", "greenhouse:airbnb"],
    "maxResults": 5,
})

for job in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(job["company"], job["title"], job["salaryMin"] if "salaryMin" in job else None, job["url"])
```

### 4. JavaScript (apify-client)

```javascript
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: 'YOUR_APIFY_TOKEN' });

const run = await client.actor('goldensky_api/career-site-jobs-feed').call({
  companies: ['greenhouse:stripe', 'greenhouse:airbnb'],
  maxResults: 5,
});

const { items } = await client.dataset(run.defaultDatasetId).listItems();
console.log(items);
```

If no job matches, the run ends as failed with a message saying why, so a pipeline never mistakes an empty table for success.

## What comes back

The sample below is the real output of a run made on 2 December 2026 with the input above. It returned three jobs. Fields are trimmed here (`team`, `workplaceType`, `employmentType`, `allLocations`, `updatedAt`, `attribution` and `scrapedAt` are left out) and long text is cut with `...`.

```json
[
  {
    "id": "greenhouse:airbnb:8432420",
    "ats": "Greenhouse",
    "company": "Airbnb",
    "title": "Senior Operations Specialist, Luxe",
    "department": "Community Support",
    "location": "Gurgaon, India",
    "remote": null,
    "salaryMin": 690000,
    "salaryMax": 930000,
    "salaryCurrency": "INR",
    "salaryPeriod": "yearly",
    "postedAt": "2026-12-02T05:08:04.000Z",
    "url": "https://careers.airbnb.com/positions/8432420?gh_jid=8432420",
    "description": "Airbnb was born in 2007 when two hosts welcomed three guests to their San Francisco home, ..."
  },
  {
    "id": "greenhouse:stripe:8432344",
    "ats": "Greenhouse",
    "company": "Stripe",
    "title": "Renewals Specialist",
    "department": "1341 Renewals",
    "location": "Singapore",
    "remote": null,
    "postedAt": "2026-12-02T01:45:18.000Z",
    "url": "https://stripe.com/jobs/search?gh_jid=8432344",
    "description": "Who we are\n\nAbout Stripe\n\nStripe is a financial infrastructure platform for businesses. ..."
  },
  {
    "id": "greenhouse:airbnb:8431495",
    "ats": "Greenhouse",
    "company": "Airbnb",
    "title": "Legal Intern, Privacy",
    "department": "Intern",
    "location": "United States",
    "remote": null,
    "salaryMin": 48,
    "salaryMax": 48,
    "salaryCurrency": "USD",
    "salaryPeriod": "hourly",
    "postedAt": "2026-12-02T01:26:51.000Z",
    "url": "https://careers.airbnb.com/positions/8431495?gh_jid=8431495",
    "description": "Airbnb was born in 2007 when two hosts welcomed three guests to their San Francisco home, ..."
  }
]
```

Three things to read from this:

- **Salary is one shape.** Every salary comes as `salaryMin`, `salaryMax`, `salaryCurrency` and `salaryPeriod`, whether it is a yearly figure in rupees or an hourly figure in dollars. Check the currency and period before you compare. The Stripe job has no salary fields because the sample shows none for it. The Actor returns salary only where the company publishes one.
- **Remote is `null` here.** Greenhouse does not mark remote jobs. The Actor sets `remote` to `true` only when the location says Remote, and otherwise leaves it `null`. `remoteOnly` follows the same rule.
- **Each row keeps the company's own link** in `url` and `applyUrl`, plus an `attribution` line. Keep them if you show the jobs anywhere.

## Cost

Pricing is from $0.003 per job on the Free and Bronze plans, $0.0026 on Silver and $0.0022 on Gold.

- **This run:** it returned 3 jobs, so 3 x $0.003 = $0.009 at the base price. Even a full 5 jobs would be $0.015.
- **1,000 results:** $3.00 on Free or Bronze, $2.60 on Silver, $2.20 on Gold.

Empty and failed runs are not charged.

## Next

- **Daily watch list.** Run it each morning with `postedWithinDays` set to 1 for a list of companies, and send new rows to Slack, a sheet or a CRM.
- **Filter by pay and place.** Add `locations` and `minSalaryUsd` to list only jobs in one place above a yearly dollar floor. Hourly and monthly pay are converted for this filter, and jobs with no listed dollar salary are dropped when it is above 0.

[Run it on Apify](https://apify.com/goldensky_api/career-site-jobs-feed)
