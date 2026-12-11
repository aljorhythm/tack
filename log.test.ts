import log, { logError, maskEveryFour } from "./log";

test("log and logError are the console's", () => {
    expect(log).toBe(console.log);
    expect(logError).toBe(console.error);
});

test("mask", () => {
    const str = "abcdefghijklmnop";
    expect(maskEveryFour(str)).toBe("abcdxxxxijklxxxx");
});

export {};
