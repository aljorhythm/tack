// When a tack was saved, as a search says it: `week` and `month` are the last 7 and 30 days, a date
// is a whole year, month or day (2026, 2026-11, 2026-11-28), and two dates with .. between are
// everything from the first to the end of the second; either can be left out. Dates are in UTC.
const DAY_MS = 24 * 60 * 60 * 1000;
const LAST_DAYS: Record<string, number | undefined> = { week: 7, month: 30 };

type Range = { from?: Date | undefined; to?: Date | undefined }; // `to` is the moment after it ends

// A year, month or day; null for anything else, a 30 February included.
function dateRange(date: string): { from: Date; to: Date } | null {
    if (!/^\d{4}(-\d{2}){0,2}$/.test(date)) {
        return null;
    }
    const year = Number(date.slice(0, 4));
    const [, month, day] = date.split("-").map(Number);
    const from = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));
    if (!from.toISOString().startsWith(date)) {
        return null;
    }
    const to = new Date(from);
    if (day) {
        to.setUTCDate(day + 1);
    } else if (month) {
        to.setUTCMonth(month);
    } else {
        to.setUTCFullYear(year + 1);
    }
    return { from, to };
}

function rangeOf(when: string, now: Date): Range | null {
    const days = LAST_DAYS[when];
    if (days) {
        return { from: new Date(now.getTime() - days * DAY_MS) };
    }
    const dots = when.indexOf("..");
    const first = dots === -1 ? when : when.slice(0, dots);
    const last = dots === -1 ? when : when.slice(dots + 2);
    if (first === "" && last === "") {
        return null;
    }
    const start: Range | null = first === "" ? {} : dateRange(first);
    const end: Range | null = last === "" ? {} : dateRange(last);
    return start && end && { from: start.from, to: end.to };
}

// The time in some text, as it's written in a query; null when it isn't one.
export function savedWhen(text: string): string | null {
    const when = text.toLowerCase();
    return rangeOf(when, new Date()) ? when : null;
}

// From when until when that is; empty for what isn't a time.
export function savedRange(when: string, now: Date): Range {
    return rangeOf(when, now) ?? {};
}
