import log, { logError } from "./log";

test("log and logError are the console's", () => {
    expect(log).toBe(console.log);
    expect(logError).toBe(console.error);
});

export {};
