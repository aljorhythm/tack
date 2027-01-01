// How many people use tack, from what the database already records: counts only, nobody's name. An
// account is active on a day it saved a tack. Days are in UTC, as in a search by date.

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK = 7;
export const MONTH = 30;
const LISTED = 14;

export type Recorded = {
    accounts: number;
    // when accounts were made, and which accounts saved a tack when: the last MONTH days at least
    signUps: Date[];
    saves: { userId: string; at: Date }[];
};

export type Analytics = {
    accounts: number;
    newAccounts: { week: number; month: number };
    active: { week: number; month: number };
    // newest first
    days: { day: string; newAccounts: number; active: number }[];
};

// The start of the first of the last `days` days, today included.
export function firstDayOf(days: number, now: Date): Date {
    const today = Math.floor(now.getTime() / DAY_MS) * DAY_MS;
    return new Date(today - (days - 1) * DAY_MS);
}

export function analytics({ accounts, signUps, saves }: Recorded, now: Date): Analytics {
    const newBetween = (from: Date, to: Date) =>
        signUps.filter((at) => at >= from && at <= to).length;
    const activeBetween = (from: Date, to: Date) =>
        new Set(saves.filter(({ at }) => at >= from && at <= to).map(({ userId }) => userId)).size;
    return {
        accounts,
        newAccounts: {
            week: newBetween(firstDayOf(WEEK, now), now),
            month: newBetween(firstDayOf(MONTH, now), now),
        },
        active: {
            week: activeBetween(firstDayOf(WEEK, now), now),
            month: activeBetween(firstDayOf(MONTH, now), now),
        },
        days: Array.from({ length: LISTED }, (_, ago) => {
            const start = firstDayOf(ago + 1, now);
            // an imported tack can be dated ahead, so today ends now
            const end = new Date(Math.min(start.getTime() + DAY_MS - 1, now.getTime()));
            return {
                day: start.toISOString().slice(0, 10),
                newAccounts: newBetween(start, end),
                active: activeBetween(start, end),
            };
        }),
    };
}
