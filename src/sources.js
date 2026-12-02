// The three public job-board endpoints this Actor reads (terms checked 2026-10-29, references/terms-ats-2026-10-29.md):
//   Greenhouse  boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true   ("Job Board data is publicly available")
//   Lever       api.lever.co/v0/postings/{site}?mode=json  (EU: api.eu.lever.co) ("These jobs may be scraped by third parties")
//   Ashby       api.ashbyhq.com/posting-api/job-board/{name}?includeCompensation=true   (never jobs.ashbyhq.com/api/, robots disallows it)
// Conditions kept: only boards the buyer names; at most 1 request a second per host; back off on 429; no account or key;
// no emails or phone numbers from job text; company name + original link on every row. A bot check is reported as `blocked`, never worked around.
// The company name is turned into a URL only after it passes a strict pattern, so no customer-supplied address is ever fetched.
import { YEARLY } from './filter.js';
import { greenhouseHtml, htmlToText, redact } from './text.js';

const AT_HOME = !!process.env.APIFY_IS_AT_HOME;
const TEST_BASE = !AT_HOME ? process.env.CAREERJOBS_TEST_BASE : undefined; // test-only: point at a local server
const HOST_GAP_MS = !AT_HOME && process.env.CAREERJOBS_NO_DELAY ? 0 : 1100;
const UA = 'Mozilla/5.0 (compatible; CareerSiteJobsFeedActor/0.1)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class SourceError extends Error {
    constructor(kind, message) { super(message); this.kind = kind; } // kind: not_found | blocked | down | bad_data
}

// ---- which company ---------------------------------------------------------------------------------------------------
export const ATS = {
    greenhouse: { name: 'Greenhouse', host: 'boards-api.greenhouse.io' },
    lever: { name: 'Lever', host: 'api.lever.co' },
    'lever-eu': { name: 'Lever', host: 'api.eu.lever.co' },
    ashby: { name: 'Ashby', host: 'api.ashbyhq.com' },
};
const PREFIX = { greenhouse: 'greenhouse', gh: 'greenhouse', lever: 'lever', 'lever-eu': 'lever-eu', ashby: 'ashby' };
const PAGE_HOSTS = {
    'boards.greenhouse.io': 'greenhouse', 'job-boards.greenhouse.io': 'greenhouse', 'jobs.lever.co': 'lever', 'jobs.eu.lever.co': 'lever-eu', 'jobs.ashbyhq.com': 'ashby',
};
const SLUG = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

/** One buyer entry -> {ats: key | null (try all three), slug}. Throws a plain-English Error for anything else. */
export function parseCompany(raw) {
    const s = String(raw ?? '').trim();
    if (!s) throw new Error('An empty company entry');
    const pre = /^([a-z-]+):(?!\/\/)(.+)$/i.exec(s);
    if (pre) {
        const ats = PREFIX[pre[1].toLowerCase()];
        const slug = pre[2].trim();
        if (!ats) throw new Error(`"${s}": unknown prefix "${pre[1]}". Use greenhouse:, lever:, lever-eu:, ashby: or a plain company name`);
        if (!SLUG.test(slug)) throw new Error(`"${s}" is not a valid company name (letters, numbers, - and _ only)`);
        return { ats, slug: slug.toLowerCase() };
    }
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(s)) {
        let u;
        try { u = new URL(/^[a-z]+:\/\//i.test(s) ? s : `https://${s}`); } catch { throw new Error(`"${s}" is not a valid address`); }
        const ats = PAGE_HOSTS[u.hostname.toLowerCase()];
        if (u.protocol !== 'https:' || !ats) throw new Error(`"${s}": only career pages on boards.greenhouse.io, job-boards.greenhouse.io, jobs.lever.co, jobs.eu.lever.co and jobs.ashbyhq.com are supported. Use a company name instead`);
        const slug = u.pathname.split('/').filter(Boolean)[0] ?? '';
        if (!SLUG.test(slug)) throw new Error(`"${s}": could not read a company name from the address`);
        return { ats, slug: slug.toLowerCase() };
    }
    if (!SLUG.test(s)) throw new Error(`"${s}" is not a valid company name (letters, numbers, - and _ only)`);
    return { ats: null, slug: s.toLowerCase() };
}

// ---- polite fetching -------------------------------------------------------------------------------------------------
const lastHit = new Map();
async function gate(host) {
    const wait = (lastHit.get(host) ?? 0) + HOST_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastHit.set(host, Date.now());
}

export async function getJson(url, host, { timeoutMs = 60000, retries = 2 } = {}) {
    let last;
    for (let i = 0; i <= retries; i++) {
        await gate(host);
        let res;
        try {
            res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs), redirect: 'error' });
        } catch (e) {
            last = new SourceError('down', e.name === 'TimeoutError' ? `no answer within ${timeoutMs / 1000} seconds` : `could not connect (${e.cause?.code ?? e.message})`);
            await sleep(500 * (i + 1));
            continue;
        }
        const text = await res.text();
        if (res.status === 404) throw new SourceError('not_found', 'no job board with this name');
        if (res.status === 403 || (/^\s*<(!doctype html|html)/i.test(text) && /just a moment|verify you are human|captcha|access denied|attention required/i.test(text.slice(0, 4000)))) {
            throw new SourceError('blocked', `showed a bot check or refused the request (HTTP ${res.status}). Nothing was got around`);
        }
        if (res.status === 429) {
            const wait = Math.min(20, Number(res.headers.get('retry-after') ?? 5) || 5);
            last = new SourceError('down', 'rate limited (HTTP 429)');
            await sleep(wait * 1000);
            continue;
        }
        if (res.status >= 500) { last = new SourceError('down', `answered HTTP ${res.status}`); await sleep(500 * (i + 1)); continue; }
        if (res.status >= 400) throw new SourceError('down', `answered HTTP ${res.status}`);
        try { return JSON.parse(text); } catch { throw new SourceError('bad_data', 'did not return valid JSON'); }
    }
    throw last;
}

// ---- normalising -----------------------------------------------------------------------------------------------------
const iso = (v) => { const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : null; };
const text = (v) => { const t = String(v ?? '').replace(/\s+/g, ' ').trim(); return t || null; };
const prettify = (slug) => slug.replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase());
const uniq = (a) => [...new Set(a.filter(Boolean))];

const periodOf = (s) => { const t = String(s ?? '').toLowerCase(); return /year|annual/.test(t) ? 'yearly' : /month/.test(t) ? 'monthly' : /week/.test(t) ? 'weekly' : /day/.test(t) ? 'daily' : /hour/.test(t) ? 'hourly' : null; };

// A salary above $3 million a year is a typo in the feed: returned as no salary.
function pay(min, max, currency, period) {
    min = num(min); max = num(max);
    if (!min && !max) return {};
    const k = YEARLY[period ?? 'yearly'] ?? 1;
    if ((max ?? min) * k > 3_000_000 || (min ?? max) * k > 3_000_000) return {};
    return { salaryMin: min ?? max, salaryMax: max ?? min, salaryCurrency: text(currency)?.toUpperCase() ?? null, salaryPeriod: period ?? 'yearly' };
}

const base = (ats, slug) => ({ ats: ATS[ats].name, companySlug: slug });

export function normaliseGreenhouse(j, slug) {
    if (!j || !j.title || !j.absolute_url) return null;
    const r = (j.pay_input_ranges ?? []).find((x) => x && (x.min_cents || x.max_cents));
    const top = r ? (r.max_cents ?? r.min_cents) / 100 : 0;
    const location = text(j.location?.name);
    const offices = uniq((j.offices ?? []).map((o) => text(o.location ?? o.name)));
    return {
        id: `greenhouse:${slug}:${j.id}`, ...base('greenhouse', slug), company: text(j.company_name) ?? prettify(slug),
        title: String(j.title).trim(), department: text(j.departments?.[0]?.name), team: null,
        location, allLocations: uniq([location, ...offices]), remote: /\bremote\b/i.test(location ?? '') ? true : null, workplaceType: null, employmentType: null,
        ...(r ? pay(r.min_cents / 100, r.max_cents / 100, r.currency_type, top >= 1000 ? 'yearly' : 'hourly') : {}),
        postedAt: iso(j.first_published ?? j.updated_at), updatedAt: iso(j.updated_at), url: j.absolute_url, applyUrl: j.absolute_url,
        description: redact(htmlToText(greenhouseHtml(j.content))),
    };
}

export function normaliseLever(j, slug) {
    if (!j || !j.text || !(j.hostedUrl || j.applyUrl)) return null;
    const c = j.categories ?? {};
    const sr = j.salaryRange;
    const body = [j.descriptionPlain ?? htmlToText(j.description), ...(j.lists ?? []).map((l) => `${text(l.text) ?? ''}\n${htmlToText(l.content)}`), j.additionalPlain ?? htmlToText(j.additional)].filter(Boolean).join('\n\n');
    const wt = text(j.workplaceType)?.toLowerCase();
    return {
        id: `lever:${slug}:${j.id}`, ...base('lever', slug), company: prettify(slug),
        title: String(j.text).trim(), department: text(c.department), team: text(c.team),
        location: text(c.location), allLocations: uniq([c.location, ...(c.allLocations ?? [])].map(text)), remote: wt ? wt === 'remote' : null, workplaceType: wt ?? null, employmentType: text(c.commitment),
        ...(sr ? pay(sr.min, sr.max, sr.currency, periodOf(sr.interval)) : {}),
        postedAt: iso(j.createdAt), updatedAt: null, url: j.hostedUrl ?? j.applyUrl, applyUrl: j.applyUrl ?? j.hostedUrl,
        description: redact(body.replace(/\n{3,}/g, '\n\n').trim()),
    };
}

export function normaliseAshby(j, slug) {
    if (!j || !j.title || !(j.jobUrl || j.applyUrl) || j.isListed === false) return null;
    const sal = (j.compensation?.summaryComponents ?? []).find((c) => c.compensationType === 'Salary');
    const loc = text(j.location);
    const second = (j.secondaryLocations ?? []).map((s) => text(s.location));
    const wt = text(j.workplaceType)?.toLowerCase();
    return {
        id: `ashby:${slug}:${j.id}`, ...base('ashby', slug), company: prettify(slug),
        title: String(j.title).trim(), department: text(j.department), team: text(j.team),
        location: loc, allLocations: uniq([loc, ...second]), remote: typeof j.isRemote === 'boolean' ? j.isRemote : wt ? wt === 'remote' : null, workplaceType: wt ?? null,
        employmentType: text(j.employmentType),
        ...(sal ? pay(sal.minValue, sal.maxValue, sal.currencyCode, periodOf(sal.interval)) : {}),
        postedAt: iso(j.publishedAt), updatedAt: null, url: j.jobUrl ?? j.applyUrl, applyUrl: j.applyUrl ?? j.jobUrl,
        description: redact(j.descriptionPlain ? String(j.descriptionPlain).trim() : htmlToText(j.descriptionHtml)),
    };
}

// ---- fetching one board ----------------------------------------------------------------------------------------------
const url = (ats, slug) => {
    const h = ATS[ats].host;
    if (TEST_BASE) return `${TEST_BASE}/${ats}/${slug}`;
    if (ats === 'greenhouse') return `https://${h}/v1/boards/${slug}/jobs?content=true&pay_transparency=true`;
    if (ats === 'ashby') return `https://${h}/posting-api/job-board/${slug}?includeCompensation=true`;
    return `https://${h}/v0/postings/${slug}?mode=json`;
};

export async function fetchBoard(ats, slug) {
    const data = await getJson(url(ats, slug), ATS[ats].host);
    if (ats === 'greenhouse') {
        if (!data || !Array.isArray(data.jobs)) throw new SourceError('bad_data', 'had no jobs list');
        return data.jobs.map((j) => normaliseGreenhouse(j, slug)).filter(Boolean);
    }
    if (ats === 'ashby') {
        if (!data || !Array.isArray(data.jobs)) throw new SourceError('bad_data', 'had no jobs list');
        return data.jobs.map((j) => normaliseAshby(j, slug)).filter(Boolean);
    }
    if (!Array.isArray(data)) throw new SourceError('bad_data', 'was not a list of postings');
    return data.map((j) => normaliseLever(j, slug)).filter(Boolean);
}
