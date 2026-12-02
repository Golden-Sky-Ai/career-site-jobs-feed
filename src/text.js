// HTML to plain text for job descriptions (no dependency), plus removal of contact details.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', bull: '•' };

export function decodeEntities(s) {
    return String(s ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
        if (e[0] === '#') { const c = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); try { return String.fromCodePoint(c); } catch { return ' '; } }
        return ENT[e.toLowerCase()] ?? m;
    });
}

export function htmlToText(html) {
    return decodeEntities(String(html ?? '')
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<li[^>]*>/gi, '\n- ')
        .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|ul|ol|tr)>/gi, '\n')
        .replace(/<[^>]+>/g, ''))
        .replace(/[ \t ]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

// Greenhouse sends its description HTML escaped once (&lt;p&gt;): decode first when there are no real tags.
export const greenhouseHtml = (s) => (/<[a-z][^>]*>/i.test(s ?? '') ? s : decodeEntities(s));

// Personal data rule: no email addresses or phone numbers from inside job text.
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+/gi;
const PHONE = /(?<![\w.])(\+\d[\d\s().-]{8,16}\d|\(\d{3}\)\s?\d{3}[-.\s]\d{4}|\b\d{3}[-.]\d{3}[-.]\d{4}\b)/g;
export const redact = (t) => String(t ?? '').replace(EMAIL, '[email removed]').replace(PHONE, '[phone removed]');
