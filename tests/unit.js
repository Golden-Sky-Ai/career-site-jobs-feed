// Fast unit checks (no network). Imported by run_tests.js; throws on the first failure.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { matches } from '../src/filter.js';
import { normaliseAshby, normaliseGreenhouse, normaliseLever, parseCompany } from '../src/sources.js';
import { decodeEntities, greenhouseHtml, htmlToText, redact } from '../src/text.js';

const fx = (n) => JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures-src', `${n}.json`), 'utf8'));

// parseCompany: every accepted form, every refused form
assert.deepEqual(parseCompany('Stripe'), { ats: null, slug: 'stripe' });
assert.deepEqual(parseCompany('greenhouse:Stripe'), { ats: 'greenhouse', slug: 'stripe' });
assert.deepEqual(parseCompany('gh:stripe'), { ats: 'greenhouse', slug: 'stripe' });
assert.deepEqual(parseCompany('lever-eu:acme'), { ats: 'lever-eu', slug: 'acme' });
assert.deepEqual(parseCompany('https://boards.greenhouse.io/stripe'), { ats: 'greenhouse', slug: 'stripe' });
assert.deepEqual(parseCompany('https://job-boards.greenhouse.io/stripe/jobs/123'), { ats: 'greenhouse', slug: 'stripe' });
assert.deepEqual(parseCompany('https://jobs.lever.co/palantir/abc-123'), { ats: 'lever', slug: 'palantir' });
assert.deepEqual(parseCompany('jobs.ashbyhq.com/ramp'), { ats: 'ashby', slug: 'ramp' });
for (const bad of ['', 'http://169.254.169.254/latest/meta-data', 'https://localhost:8080/x', 'http://boards.greenhouse.io/stripe', 'https://example.com/careers', 'https://boards.greenhouse.io.evil.com/stripe', 'https://user@jobs.lever.co.evil.test/x', 'a/b', '../etc', 'bogus:thing', 'greenhouse:a b', 'x'.repeat(80), '127.0.0.1', 'file:///etc/passwd']) {
    assert.throws(() => parseCompany(bad), Error, `should refuse ${JSON.stringify(bad)}`);
}

// text
assert.equal(decodeEntities('a &amp; b &#x41; &#66;'), 'a & b A B');
assert.equal(htmlToText(greenhouseHtml('&lt;p&gt;Hi &amp;amp; bye&lt;/p&gt;&lt;ul&gt;&lt;li&gt;one&lt;/li&gt;&lt;/ul&gt;')), 'Hi & bye\n\n- one');
assert.equal(htmlToText(greenhouseHtml('<p>Real <b>tags</b></p>')), 'Real tags');
assert.equal(redact('Mail jane.doe+jobs@Example.co.uk now'), 'Mail [email removed] now');
assert.equal(redact('Call +1 (415) 555-0134 or 415-555-0198 or (212) 555 0100'), 'Call [phone removed] or [phone removed] or [phone removed]');
assert.equal(redact('Pay $120,000 - $150,000, 401(k) and 10% bonus, 2026-11-19, 48 weeks'), 'Pay $120,000 - $150,000, 401(k) and 10% bonus, 2026-11-19, 48 weeks');

// normalisers on real captured postings
const g = normaliseGreenhouse(fx('greenhouse').jobs[0], 'stripe');
assert.equal(g.ats, 'Greenhouse'); assert.equal(g.company, 'Stripe'); assert.ok(g.url.startsWith('https://')); assert.ok(g.description.length > 200 && !/<\w+>|&lt;/.test(g.description));
assert.equal(normaliseGreenhouse({ title: 'x' }, 's'), null);
const gp = normaliseGreenhouse({ ...fx('greenhouse').jobs[0], pay_input_ranges: [{ min_cents: 12000000, max_cents: 15000000, currency_type: 'USD' }] }, 'stripe');
assert.deepEqual([gp.salaryMin, gp.salaryMax, gp.salaryCurrency, gp.salaryPeriod], [120000, 150000, 'USD', 'yearly']);
const l = normaliseLever(fx('lever')[1], 'palantir');
assert.equal(l.ats, 'Lever'); assert.equal(l.company, 'Palantir'); assert.ok(l.description.length > 200);
const lp = normaliseLever({ ...fx('lever')[1], salaryRange: { min: 50, max: 70, currency: 'gbp', interval: 'per-hour-wage' } }, 'palantir');
assert.deepEqual([lp.salaryMin, lp.salaryMax, lp.salaryCurrency, lp.salaryPeriod], [50, 70, 'GBP', 'hourly']);
const a = normaliseAshby(fx('ashby').jobs[0], 'ramp');
assert.deepEqual([a.salaryMin, a.salaryMax, a.salaryCurrency, a.salaryPeriod], [211400, 290600, 'USD', 'yearly']);
assert.equal(a.remote, true); assert.equal(a.company, 'Ramp');
assert.equal(normaliseAshby({ ...fx('ashby').jobs[0], isListed: false }, 'ramp'), null);
const typo = normaliseLever({ ...fx('lever')[1], salaryRange: { min: 90000000, max: 99000000, currency: 'usd', interval: 'per-year-salary' } }, 'x');
assert.equal(typo.salaryMin, undefined); // above $3 million a year is treated as no salary

// filters
const f0 = { keywords: [], excludeKeywords: [], locations: [], remoteOnly: false, minSalaryUsd: 0, postedAfter: new Date(0) };
const job = { title: 'Senior Data Engineer', department: 'Engineering', team: null, location: 'London, UK', allLocations: ['London, UK', 'Remote (US)'], remote: true, postedAt: new Date().toISOString(), description: 'We use Python and SQL.', salaryMin: 100000, salaryMax: 120000, salaryCurrency: 'USD', salaryPeriod: 'yearly' };
assert.ok(matches(job, f0));
assert.ok(matches(job, { ...f0, keywords: ['python'] }));
assert.ok(!matches(job, { ...f0, keywords: ['pyth'] })); // whole words only
assert.ok(!matches(job, { ...f0, excludeKeywords: ['senior'] }));
assert.ok(matches(job, { ...f0, excludeKeywords: ['python'] })); // exclude looks at title/department/team only
assert.ok(matches(job, { ...f0, locations: ['remote (us)'] }));
assert.ok(!matches(job, { ...f0, locations: ['paris'] }));
assert.ok(!matches({ ...job, remote: null }, { ...f0, remoteOnly: true }));
assert.ok(matches(job, { ...f0, minSalaryUsd: 120000 }) && !matches(job, { ...f0, minSalaryUsd: 120001 }));
assert.ok(matches({ ...job, salaryMax: 60, salaryMin: 50, salaryPeriod: 'hourly' }, { ...f0, minSalaryUsd: 100000 })); // 60 x 2080
assert.ok(!matches({ ...job, salaryCurrency: 'EUR' }, { ...f0, minSalaryUsd: 1 }));
assert.ok(!matches({ ...job, postedAt: '2020-01-01T00:00:00Z' }, { ...f0, postedAfter: new Date('2021-01-01') }));
assert.ok(!matches({ ...job, postedAt: null }, f0));
console.log('unit checks passed');
