// Local test runner: unit checks, then one fresh Actor run per case (own storage dir) against a local server that plays the three
// job boards (real captured postings with dates moved to "now", one posting with an email and phone added) and their failure modes.
// Two cases read the real boards. Samples peak memory of the process tree, checks every row and writes tests/results.json.
// Exits 0 only when ALL cases pass. Usage: node tests/run_tests.js [id ...]
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
await import('./unit.js');
const only = process.argv.slice(2).map(Number);
const FX = Object.fromEntries(['greenhouse', 'lever', 'ashby'].map((n) => [n, JSON.parse(fs.readFileSync(path.join(here, 'fixtures-src', `${n}.json`), 'utf8'))]));
const cases = JSON.parse(fs.readFileSync(path.join(here, 'inputs.json'), 'utf8'));
const KNOWN = { greenhouse: 'stripe', lever: 'palantir', ashby: 'ramp' }; // the only company each board "has"
const H = 3600 * 1000;
const counters = new Map();

const fixture = (ats) => {
    const now = Date.now();
    const at = (i) => now - i * 20 * H;
    if (ats === 'greenhouse') return { ...FX.greenhouse, jobs: FX.greenhouse.jobs.map((j, i) => ({ ...j, first_published: new Date(at(i)).toISOString() })) };
    if (ats === 'lever') return FX.lever.map((j, i) => ({ ...j, createdAt: at(i) }));
    return { ...FX.ashby, jobs: FX.ashby.jobs.map((j, i) => ({ ...j, publishedAt: new Date(at(i)).toISOString() })) };
};

const server = http.createServer((req, res) => {
    const [, mode, ats, slug] = new URL(req.url, 'http://x').pathname.split('/');
    const key = `${mode}/${ats}/${slug}`;
    const n = (counters.get(key) ?? 0) + 1; counters.set(key, n);
    const send = (code, body, type = 'application/json', extra = {}) => { res.writeHead(code, { 'content-type': type, ...extra }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
    if (mode === 'all_blocked') return send(403, '<!DOCTYPE html><html><head><title>Just a moment...</title></head><body>Checking your browser before accessing the site.</body></html>', 'text/html');
    if (mode === 'all_down') return send(500, 'oops', 'text/plain');
    if (mode === 'gh_down' && ats === 'greenhouse') return send(500, 'oops', 'text/plain');
    if (KNOWN[ats] !== slug) return send(404, ats === 'ashby' ? 'Not Found' : '{"ok":false,"error":"Document not found"}');
    if (mode === 'badjson') return send(200, '{not json', 'text/plain');
    if (mode === 'rl429' && n === 1) return send(429, 'slow down', 'text/plain', { 'retry-after': '1' });
    return send(200, fixture(ats));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

function treeRssMb(rootPid) {
    const out = execFileSync('ps', ['-A', '-o', 'pid=,ppid=,rss=']).toString().trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number));
    const kids = new Map(); const rss = new Map();
    for (const [pid, ppid, r] of out) { rss.set(pid, r); if (!kids.has(ppid)) kids.set(ppid, []); kids.get(ppid).push(pid); }
    let total = 0; const stack = [rootPid];
    while (stack.length) { const p = stack.pop(); total += rss.get(p) ?? 0; stack.push(...(kids.get(p) ?? [])); }
    return total / 1024;
}

const esc = (w) => w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasWord = (text, w) => new RegExp(`(^|[^a-z0-9])${esc(w)}([^a-z0-9]|$)`).test(text);
const head = (j) => [j.title, j.department, j.team].filter(Boolean).join(' \n ').toLowerCase();
const yearly = (j) => { const t = j.salaryMax ?? j.salaryMin; if (!t || j.salaryCurrency !== 'USD') return null; return t * ({ yearly: 1, monthly: 12, weekly: 52, daily: 260, hourly: 2080 }[j.salaryPeriod] ?? 1); };

async function runCase(c) {
    counters.clear();
    const dir = path.join(here, 'runs', String(c.id));
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, 'key_value_stores', 'default'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'key_value_stores', 'default', 'INPUT.json'), JSON.stringify(c.input));
    const env = { ...process.env, APIFY_LOCAL_STORAGE_DIR: dir, CRAWLEE_STORAGE_DIR: dir, APIFY_LOG_LEVEL: 'INFO' };
    delete env.APIFY_IS_AT_HOME; delete env.CAREERJOBS_TEST_BASE; delete env.CAREERJOBS_NO_DELAY;
    if (c.mode !== 'live') { env.CAREERJOBS_TEST_BASE = `${BASE}/${c.mode}`; env.CAREERJOBS_NO_DELAY = '1'; }
    const t0 = Date.now(); let peak = 0;
    const child = spawn('node', ['src/main.js'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
    const timer = setInterval(() => { try { peak = Math.max(peak, treeRssMb(child.pid)); } catch { /* ignore */ } }, 200);
    const exitCode = await new Promise((res) => child.on('close', res));
    clearInterval(timer);
    const seconds = (Date.now() - t0) / 1000;
    const dsDir = path.join(dir, 'datasets', 'default');
    const rows = fs.existsSync(dsDir) ? fs.readdirSync(dsDir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dsDir, f), 'utf8'))) : [];
    const sumFile = path.join(dir, 'key_value_stores', 'default', 'SUMMARY.json');
    const summary = fs.existsSync(sumFile) ? JSON.parse(fs.readFileSync(sumFile, 'utf8')) : null;
    const problems = [];
    const e = c.expect ?? {};

    if (c.expectFail) {
        if (exitCode === 0) problems.push('run should have failed');
        if (rows.length) problems.push(`failed run still produced ${rows.length} rows`);
        if (!log.includes(c.expectFail)) problems.push(`failure message lacks "${c.expectFail}"`);
        if (summary && summary.pushed) problems.push('failed run charged jobs');
    } else {
        if (exitCode !== 0) problems.push(`exit code ${exitCode}`);
        if (!rows.length) problems.push('no rows');
        if (e.minRows !== undefined && rows.length < e.minRows) problems.push(`rows ${rows.length} < ${e.minRows}`);
        if (e.maxRows !== undefined && rows.length > e.maxRows) problems.push(`rows ${rows.length} > ${e.maxRows}`);
        if (e.exactRows !== undefined && rows.length !== e.exactRows) problems.push(`rows ${rows.length} != ${e.exactRows}`);
        for (const [k, v] of Object.entries(e.companyStatus ?? {})) if (summary?.companies?.[k]?.status !== v) problems.push(`company ${k}: expected ${v}, got ${summary?.companies?.[k]?.status}`);
        if (e.companyCount !== undefined && Object.keys(summary?.companies ?? {}).length !== e.companyCount) problems.push(`companies read ${Object.keys(summary?.companies ?? {}).length} != ${e.companyCount}`);
        for (const b of e.atsAll ?? []) if (!rows.some((r) => r.ats === b)) problems.push(`no row from ${b}`);
        if (e.atsOnly) for (const r of rows) if (!e.atsOnly.includes(r.ats)) { problems.push(`row from ${r.ats}`); break; }
        if (summary && summary.pushed !== rows.length) problems.push(`summary pushed ${summary.pushed} != rows ${rows.length}`);
        if (e.descriptionHas && !rows.some((r) => (r.description ?? '').includes(e.descriptionHas))) problems.push(`no description has "${e.descriptionHas}"`);
        for (const r of rows) {
            if (e.keywordsAny && !e.keywordsAny.some((w) => hasWord(`${head(r)} \n ${(r.description ?? '').toLowerCase()}`, w))) { problems.push(`"${r.title}" has none of ${e.keywordsAny}`); break; }
            if (e.headLacks && e.headLacks.some((w) => hasWord(head(r), w))) { problems.push(`"${r.title}" has an excluded word`); break; }
            if (e.locationsAny) {
                const loc = [r.location, ...r.allLocations].join(' | ').toLowerCase();
                if (!e.locationsAny.some((l) => loc.includes(l))) { problems.push(`"${r.title}" location "${r.location}" does not fit`); break; }
            }
            if (e.allRemote && r.remote !== true) { problems.push(`"${r.title}" is not remote`); break; }
            if (e.salaryAtLeast && !(yearly(r) >= e.salaryAtLeast)) { problems.push(`"${r.title}" salary ${yearly(r)} < ${e.salaryAtLeast}`); break; }
            if (e.withinDays && Date.now() - new Date(r.postedAt) > e.withinDays * 86400000 + 3600000) { problems.push(`"${r.title}" older than ${e.withinDays} day(s)`); break; }
            if (e.noDescription && r.description !== null) { problems.push('description should be null'); break; }
        }
    }
    // Rules for every row of every case
    const ids = new Set();
    let prev = '9';
    for (const r of rows) {
        if (!r.title || !r.company) problems.push(`row without title/company: ${r.id}`);
        if (!/^https:\/\//.test(r.url ?? '') || !/^https:\/\//.test(r.applyUrl ?? '')) problems.push(`${r.id}: url/applyUrl missing`);
        if (!['Greenhouse', 'Lever', 'Ashby'].includes(r.ats)) problems.push(`${r.id}: bad ats ${r.ats}`);
        if (!r.attribution?.includes(r.company) || !r.attribution.includes(r.url)) problems.push(`${r.id}: attribution lacks company or link`);
        if (ids.has(r.id)) problems.push(`duplicate id ${r.id}`); ids.add(r.id);
        if (!r.postedAt) problems.push(`${r.id}: no postedAt`);
        if (String(r.postedAt) > prev) problems.push(`${r.id}: not newest first`); prev = String(r.postedAt);
        if (/<(p|div|li|br|h\d|span|strong)[ >\/]|&lt;|&amp;/i.test(r.description ?? '')) problems.push(`${r.id}: description still has HTML`);
        if (/[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z]{2,}/i.test(r.description ?? '')) problems.push(`${r.id}: email address left in description`);
        if (/\+\d[\d\s().-]{8,16}\d|\(\d{3}\)\s?\d{3}[-.\s]\d{4}|\b\d{3}[-.]\d{3}[-.]\d{4}\b/.test(r.description ?? '')) problems.push(`${r.id}: phone number left in description`);
        if (!Array.isArray(r.allLocations)) problems.push(`${r.id}: allLocations not a list`);
        if ('status' in r) problems.push(`${r.id}: result row has a status field`);
        if (r.salaryMin != null && !(r.salaryMin > 0 && r.salaryMax >= r.salaryMin && r.salaryCurrency && r.salaryPeriod)) problems.push(`${r.id}: salary incomplete`);
    }
    return { id: c.id, name: c.name, pass: problems.length === 0, problems, exitCode, seconds, peakRssMb: +peak.toFixed(0), rows: rows.length, companies: summary?.companies, fetched: summary?.fetched, tail: problems.length ? log.split('\n').slice(-6).join('\n') : undefined };
}

const results = [];
for (const c of cases) {
    if (only.length && !only.includes(c.id)) continue;
    const r = await runCase(c);
    results.push(r);
    console.log(`${r.pass ? 'PASS' : 'FAIL'} #${r.id} ${r.name} | ${r.seconds.toFixed(1)}s peak ${r.peakRssMb}MB rows ${r.rows}`);
    for (const p of r.problems) console.log(`     - ${p}`);
    if (r.tail) console.log(r.tail.split('\n').map((l) => `       ${l}`).join('\n'));
}
server.close();
fs.writeFileSync(path.join(here, 'results.json'), JSON.stringify(results, null, 2));
const pass = results.filter((r) => r.pass).length;
console.log(`\n${pass}/${results.length} cases passed (${((pass / results.length) * 100).toFixed(0)}%)`);
process.exit(pass === results.length ? 0 : 1);
