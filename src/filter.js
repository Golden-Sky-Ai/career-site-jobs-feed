// Filters over the common job shape. Keywords match whole words/phrases, case-insensitive.
export const YEARLY = { yearly: 1, monthly: 12, weekly: 52, daily: 260, hourly: 2080 };

export const list = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]).map((x) => String(x).trim()).filter(Boolean);

const esc = (w) => w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasWord = (text, w) => new RegExp(`(^|[^a-z0-9])${esc(w)}([^a-z0-9]|$)`).test(text);

export const yearlyPay = (j) => {
    const top = j.salaryMax ?? j.salaryMin;
    return top ? top * (YEARLY[j.salaryPeriod] ?? 1) : null;
};

export function matches(j, f) {
    if (j.postedAt == null || new Date(j.postedAt) < f.postedAfter) return false;
    const head = [j.title, j.department, j.team].filter(Boolean).join(' \n ').toLowerCase();
    if (f.keywords.length) {
        const all = `${head} \n ${(j.description ?? '').toLowerCase()}`;
        if (!f.keywords.some((w) => hasWord(all, w))) return false;
    }
    if (f.excludeKeywords.some((w) => hasWord(head, w))) return false;
    if (f.locations.length) {
        const loc = [j.location, ...(j.allLocations ?? [])].filter(Boolean).join(' | ').toLowerCase();
        if (!f.locations.some((l) => loc.includes(l.toLowerCase()))) return false;
    }
    if (f.remoteOnly && j.remote !== true) return false;
    if (f.minSalaryUsd > 0) {
        const y = yearlyPay(j);
        if (j.salaryCurrency !== 'USD' || !(y >= f.minSalaryUsd)) return false;
    }
    return true;
}
