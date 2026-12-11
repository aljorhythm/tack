import { loginLinkUsername, signInWithLoginCode } from "./login-link";
import * as accounts from "../accounts/account-repository";
import * as codes from "../identity/login-link-repository";
import * as token from "../identity/token";

jest.mock("../accounts/account-repository", () => ({ findAccountById: jest.fn() }));
jest.mock("../identity/login-link-repository", () => ({
    consumeLoginCode: jest.fn(),
    findLoginCodeUser: jest.fn(),
}));
jest.mock("../identity/token", () => ({ generateAccessToken: jest.fn() }));

const accountRepo = jest.mocked(accounts);
const codeRepo = jest.mocked(codes);
const tokens = jest.mocked(token);
const account = { id: "user-1", email: "me@example.com", username: "me" };

beforeEach(() => jest.resetAllMocks());

describe("loginLinkUsername", () => {
    test("the username a code is for, without using it up", async () => {
        codeRepo.findLoginCodeUser.mockResolvedValue("user-1");
        accountRepo.findAccountById.mockResolvedValue(account);

        expect(await loginLinkUsername("code")).toBe("me");
        expect(codeRepo.findLoginCodeUser).toHaveBeenCalledWith("code");
        expect(codeRepo.consumeLoginCode).not.toHaveBeenCalled();
    });

    test("null for an unknown, used or expired code, or an account that's gone", async () => {
        codeRepo.findLoginCodeUser.mockResolvedValueOnce(null).mockResolvedValueOnce("gone");
        accountRepo.findAccountById.mockResolvedValue(null);

        expect(await loginLinkUsername("bad")).toBeNull();
        expect(accountRepo.findAccountById).not.toHaveBeenCalledWith(null);
        expect(await loginLinkUsername("orphan")).toBeNull();
    });
});

describe("signInWithLoginCode", () => {
    test("uses the code up and gives a token for its user", async () => {
        codeRepo.consumeLoginCode.mockResolvedValue("user-1");
        accountRepo.findAccountById.mockResolvedValue(account);
        tokens.generateAccessToken.mockResolvedValue("jwt");

        expect(await signInWithLoginCode("code")).toEqual({ token: "jwt", username: "me" });
        expect(codeRepo.consumeLoginCode).toHaveBeenCalledWith("code");
        expect(tokens.generateAccessToken).toHaveBeenCalledWith("user-1");
    });

    test("null, and no token, for a bad code or an account that's gone", async () => {
        codeRepo.consumeLoginCode.mockResolvedValueOnce(null).mockResolvedValueOnce("gone");
        accountRepo.findAccountById.mockResolvedValue(null);

        expect(await signInWithLoginCode("bad")).toBeNull();
        expect(await signInWithLoginCode("orphan")).toBeNull();
        expect(tokens.generateAccessToken).not.toHaveBeenCalled();
    });
});
