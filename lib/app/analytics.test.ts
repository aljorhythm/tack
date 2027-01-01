import { analytics, firstDayOf, MONTH } from "./analytics";

const now = new Date("2027-01-31T15:00:00Z");
const at = (time: string) => new Date(time);

describe("firstDayOf()", () => {
    test("the last days count today, from midnight UTC", () => {
        expect(firstDayOf(1, now)).toEqual(at("2027-01-31T00:00:00Z"));
        expect(firstDayOf(7, now)).toEqual(at("2027-01-25T00:00:00Z"));
        expect(firstDayOf(MONTH, now)).toEqual(at("2027-01-02T00:00:00Z"));
    });
});

describe("analytics()", () => {
    test("new accounts, in the last 7 and 30 days and per day", () => {
        const { accounts, newAccounts, days } = analytics(
            {
                accounts: 9,
                signUps: [
                    at("2027-01-31T14:00:00Z"),
                    at("2027-01-25T00:00:00Z"),
                    at("2027-01-24T23:59:59Z"),
                    at("2027-01-02T00:00:00Z"),
                    at("2027-01-01T23:59:59Z"),
                ],
                saves: [],
            },
            now,
        );
        expect(accounts).toBe(9);
        expect(newAccounts).toEqual({ week: 2, month: 4 });
        expect(days.filter((day) => day.newAccounts > 0)).toEqual([
            { day: "2027-01-31", newAccounts: 1, active: 0 },
            { day: "2027-01-25", newAccounts: 1, active: 0 },
            { day: "2027-01-24", newAccounts: 1, active: 0 },
        ]);
    });

    test("active accounts: each counts once in a period, however much it saved", () => {
        const { active, days } = analytics(
            {
                accounts: 3,
                signUps: [],
                saves: [
                    { userId: "a", at: at("2027-01-31T01:00:00Z") },
                    { userId: "a", at: at("2027-01-31T02:00:00Z") },
                    { userId: "a", at: at("2027-01-30T02:00:00Z") },
                    { userId: "b", at: at("2027-01-31T03:00:00Z") },
                    { userId: "c", at: at("2027-01-10T03:00:00Z") },
                ],
            },
            now,
        );
        expect(active).toEqual({ week: 2, month: 3 });
        expect(days.slice(0, 2)).toEqual([
            { day: "2027-01-31", newAccounts: 0, active: 2 },
            { day: "2027-01-30", newAccounts: 0, active: 1 },
        ]);
    });

    test("14 days, newest first, quiet ones too; an imported tack dated ahead counts nowhere", () => {
        const { active, days } = analytics(
            { accounts: 1, signUps: [], saves: [{ userId: "a", at: at("2027-02-05T00:00:00Z") }] },
            now,
        );
        expect(active).toEqual({ week: 0, month: 0 });
        expect(days).toHaveLength(14);
        expect(days[0]?.day).toBe("2027-01-31");
        expect(days[13]?.day).toBe("2027-01-18");
        expect(days.every((day) => day.active === 0 && day.newAccounts === 0)).toBe(true);
    });
});
