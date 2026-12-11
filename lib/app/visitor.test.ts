import NotLoggedInUserClass from "./visitor";
import { UserClass } from "./user";
import * as tacks from "../tacks/tack-repository";
import * as accounts from "../accounts/account-repository";

jest.mock("../tacks/tack-repository", () => ({
    getTacksByUserId: jest.fn(),
    groupTagsByUserId: jest.fn(),
    countTacksByUserId: jest.fn(),
}));
jest.mock("../accounts/account-repository", () => ({
    findAccount: jest.fn(),
    findAccountByEmailAndPassword: jest.fn(),
    findAccountById: jest.fn(),
}));
jest.mock("../page-content/page-content", () => ({ getText: jest.fn(), getTitle: jest.fn() }));

const repo = jest.mocked(tacks);
const accountRepo = jest.mocked(accounts);
const visitor = () => new NotLoggedInUserClass();

beforeEach(() => jest.resetAllMocks());

test("a visitor reads a profile's tacks: all, filtered by a query, or none for an empty query", async () => {
    repo.getTacksByUserId.mockResolvedValue([]);

    await visitor().getTacksByUserId("them", null);
    expect(repo.getTacksByUserId).toHaveBeenLastCalledWith("them", undefined);

    await visitor().getTacksByUserId("them", "a | b");
    expect(repo.getTacksByUserId).toHaveBeenLastCalledWith(
        "them",
        UserClass.queryToGetTacksFilter("a | b"),
    );

    repo.getTacksByUserId.mockClear();
    expect(await visitor().getTacksByUserId("them", "")).toEqual([]);
    expect(repo.getTacksByUserId).not.toHaveBeenCalled();
});

test("a visitor finds a user by username", async () => {
    const account = { id: "id", email: "them@example.com", username: "them" };
    accountRepo.findAccount.mockResolvedValueOnce(account).mockResolvedValueOnce(null);

    expect((await visitor().getUserByUsername("them"))?.toObject()).toEqual(account);
    expect(accountRepo.findAccount).toHaveBeenCalledWith({ username: "them" });
    expect(await visitor().getUserByUsername("nobody")).toBeNull();
});

test("a visitor sees a profile's tag counts and tack count", async () => {
    repo.groupTagsByUserId.mockResolvedValue([{ tag: "a", count: 1 }]);
    repo.countTacksByUserId.mockResolvedValue(4);

    expect(await visitor().getTagCountsByUserId("them")).toEqual([{ tag: "a", count: 1 }]);
    expect(repo.groupTagsByUserId).toHaveBeenCalledWith("them");
    expect(await visitor().countTacksByUserId("them")).toBe(4);
    expect(repo.countTacksByUserId).toHaveBeenCalledWith("them");
});
