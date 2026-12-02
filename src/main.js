// Career Site Jobs Feed. Apify SDK v3. Reads the public job boards of the companies the buyer names (Greenhouse, Lever, Ashby), filters,
// and charges the `job` event only for a job that is pushed to the dataset. No browser, no proxy, no paid API, no LLM, no login.
// A board that is missing, blocked or down is reported in the run summary and is free; a run with no jobs fails.
import { Actor, log } from 'apify';
import { list, matches } from './filter.js';
import { ATS, SourceError, fetchBoard, parseCompany } from './sources.js';

const CHUNK = 50;
const MAX_COMPANIES = 200;
const ALL = ['greenhouse', 'lever', 'ashby'];
const explain = { not_found: 'was not found', blocked: 'showed a bot check (nothing was got around)', down: 'is down or rate limiting', bad_data: 'sent data we could not read' };

export async function run() {
    const input = (await Actor.getInput()) ?? {};
    const raw = list(input.companies);
    if (!raw.length) { await Actor.fail('Add at least one company in "Companies": a name like stripe, greenhouse:stripe, or a career page address like https://jobs.lever.co/palantir.'); return; }
    if (raw.length > MAX_COMPANIES) { await Actor.fail(`Too many companies (${raw.length}). The most per run is ${MAX_COMPANIES}.`); return; }
    const entries = new Map();
    for (const r of raw) {
        let c;
        try { c = parseCompany(r); } catch (e) { await Actor.fail(e.message); return; }
        entries.set(`${c.ats ?? '*'}|${c.slug}`, c);
    }
    const days = Math.min(365, Math.max(1, Number(input.postedWithinDays ?? 30) || 30));
    const f = {
        keywords: list(input.keywords), excludeKeywords: list(input.excludeKeywords), locations: list(input.locations),
        remoteOnly: input.remoteOnly === true, minSalaryUsd: Math.max(0, Number(input.minSalaryUsd ?? 0) || 0),
        postedAfter: new Date(Date.now() - days * 86400000),
    };
    const maxResults = Math.min(5000, Math.max(1, Number(input.maxResults ?? 100) || 100));
    const includeDescription = input.includeDescription !== false;

    const summary = { companies: {}, fetched: 0, matched: 0, pushed: 0, charged: 0, filters: { ...f, postedAfter: f.postedAfter.toISOString() } };
    const all = [];
    const seen = new Set();
    for (const c of entries.values()) {
        const label = c.ats ? `${c.ats}:${c.slug}` : c.slug;
        const tried = c.ats ? [c.ats] : ALL;
        const outcome = { status: 'not_found', boards: {} };
        for (const ats of tried) {
            try {
                const jobs = await fetchBoard(ats, c.slug);
                outcome.boards[ATS[ats].name] = { status: 'ok', fetched: jobs.length };
                outcome.status = 'ok';
                summary.fetched += jobs.length;
                for (const j of jobs) if (!seen.has(j.id)) { seen.add(j.id); all.push(j); }
            } catch (e) {
                if (!(e instanceof SourceError)) throw e;
                outcome.boards[ATS[ats].name] = { status: e.kind, message: e.message };
                if (outcome.status !== 'ok' && e.kind !== 'not_found') outcome.status = e.kind;
                if (e.kind !== 'not_found') log.warning(`${label} on ${ATS[ats].name}: ${e.kind}: ${e.message}`);
            }
        }
        summary.companies[label] = outcome;
    }

    const hits = all.filter((j) => matches(j, f));
    summary.matched = hits.length;
    hits.sort((a, b) => String(b.postedAt).localeCompare(String(a.postedAt)));
    const now = new Date().toISOString();
    const rows = hits.slice(0, maxResults).map((j) => ({
        ...j, description: includeDescription ? j.description : null,
        attribution: `Source: ${j.company} career page (${j.ats}). Original listing: ${j.url}`, scrapedAt: now,
    }));

    // Charge exactly what is pushed: pushData with an event name charges one `job` per row, after the row is accepted.
    for (let i = 0; i < rows.length; i += CHUNK) {
        const part = rows.slice(i, i + CHUNK);
        const res = await Actor.pushData(part, 'job');
        summary.pushed += part.length;
        summary.charged += res?.chargedCount ?? part.length; // locally there is no pricing: count the pushes
        if (res?.eventChargeLimitReached) { log.warning('Spending limit reached, stopping.'); summary.stoppedAtSpendingLimit = true; break; }
    }

    await Actor.setValue('SUMMARY', summary);
    const bad = Object.entries(summary.companies).filter(([, v]) => v.status !== 'ok');
    const badText = bad.map(([k, v]) => `${k} ${explain[v.status]}`).join('; ');
    if (!summary.pushed) {
        const why = bad.length === entries.size
            ? `Every company failed: ${badText}. Check the names (the part after the last / in the company's career page address). Nothing was charged.`
            : `No job matched your filters (${summary.fetched} jobs read, ${summary.matched} matched). Try fewer keywords or a longer "Posted within" period. Nothing was charged.`;
        await Actor.fail(why);
        return;
    }
    const note = bad.length ? ` Not read (free): ${badText}.` : '';
    await Actor.setStatusMessage(`${summary.pushed} jobs.${note}`);
    log.info(`Done: ${summary.pushed} jobs from ${summary.fetched} read.${note}`);
}

await Actor.init();
try { await run(); } finally { await Actor.exit(); }
