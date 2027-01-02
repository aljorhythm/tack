import { nextTitleTry } from "./title-retry";

const now = new Date("2027-01-02T10:00:00.000Z");

test("a title is tried again after a minute, then less and less often", () => {
    expect(nextTitleTry(1, now)).toEqual(new Date("2027-01-02T10:01:00.000Z"));
    expect(nextTitleTry(2, now)).toEqual(new Date("2027-01-02T10:10:00.000Z"));
    expect(nextTitleTry(5, now)).toEqual(new Date("2027-01-03T10:00:00.000Z"));
    expect(nextTitleTry(7, now)).toEqual(new Date("2027-01-09T10:00:00.000Z"));
});

test("after eight tries, over eleven days, it stops", () => {
    expect(nextTitleTry(8, now)).toBeNull();
});
