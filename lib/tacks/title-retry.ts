// A tack whose page's title couldn't be read is tried again, soon at first and then less and less:
// a site is often only slow or down for a moment, but some never answer.
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WAITS = [MINUTE, 10 * MINUTE, HOUR, 6 * HOUR, DAY, 3 * DAY, 7 * DAY];

// When to try again after this many failed tries, or null to stop trying.
export function nextTitleTry(attempts: number, now: Date): Date | null {
    const wait = WAITS[attempts - 1];
    return wait === undefined ? null : new Date(now.getTime() + wait);
}
