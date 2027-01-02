/**
 * @jest-environment node
 */
import { logError } from "../../log";
import * as pageContent from "../page-content/page-content";
import * as tacks from "../tacks/tack-repository";
import { keepRetryingTitles, retryTitles } from "./title-retries";

jest.mock("../../log", () => ({ logError: jest.fn() }));
jest.mock("../tacks/tack-repository", () => ({
    claimTackWithoutTitle: jest.fn(),
    retryTitleAt: jest.fn(),
    setTitle: jest.fn(),
}));
jest.mock("../page-content/page-content", () => ({ getTitle: jest.fn() }));

const repo = jest.mocked(tacks);
const pages = jest.mocked(pageContent);

const now = new Date("2027-01-02T10:00:00.000Z");

beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers({ doNotFake: ["performance"], now });
    repo.claimTackWithoutTitle.mockResolvedValue(null);
});
afterEach(() => jest.useRealTimers());

test("a title that can be read now is saved, tidied", async () => {
    repo.claimTackWithoutTitle.mockResolvedValueOnce({ id: "a", url: "a.invalid", attempts: 1 });
    pages.getTitle.mockResolvedValue(" A\n video ");
    await retryTitles("https://tack.example");
    expect(pages.getTitle).toHaveBeenCalledWith("a.invalid", {
        ownOrigin: "https://tack.example",
        timeoutMs: 20_000,
    });
    expect(repo.setTitle).toHaveBeenCalledWith("a", "A video");
    expect(repo.retryTitleAt).not.toHaveBeenCalled();
});

test("one that still can't is tried again later", async () => {
    repo.claimTackWithoutTitle.mockResolvedValueOnce({ id: "a", url: "a.invalid", attempts: 2 });
    pages.getTitle.mockResolvedValue(null);
    await retryTitles(undefined);
    expect(repo.setTitle).not.toHaveBeenCalled();
    expect(repo.retryTitleAt).toHaveBeenCalledWith("a", new Date("2027-01-02T10:10:00.000Z"));
});

test("a round stops at its limit, and the rest wait for the next", async () => {
    repo.claimTackWithoutTitle.mockResolvedValue({ id: "a", url: "a.invalid", attempts: 1 });
    pages.getTitle.mockResolvedValue(null);
    await retryTitles(undefined, 3);
    expect(pages.getTitle).toHaveBeenCalledTimes(3);
});

test("rounds go on, also after one that failed", async () => {
    repo.claimTackWithoutTitle.mockRejectedValueOnce(new Error("no database"));
    keepRetryingTitles(1000, undefined);
    expect(repo.claimTackWithoutTitle).not.toHaveBeenCalled();
    for (const rounds of [1, 2, 3]) {
        jest.advanceTimersByTime(1000);
        // the round's promises, which fake timers don't run
        for (let i = 0; i < 10; i++) await Promise.resolve();
        expect(repo.claimTackWithoutTitle).toHaveBeenCalledTimes(rounds);
    }
    expect(logError).toHaveBeenCalledTimes(1);
});
