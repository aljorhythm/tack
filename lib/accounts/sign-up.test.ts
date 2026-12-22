/**
 * @jest-environment node
 */
import { AccountTakenError, SignUpRefusedError, UsernameRefusedError } from "./account";
import {
    createAccount,
    findAccountsByUsernameOrEmail,
    setChosenUsername,
} from "./account-repository";
import {
    SIGN_UP_INPUT,
    chooseUsername,
    createUser,
    passwordSignUpOpen,
    signUpErrors,
} from "./sign-up";

jest.mock("./account-repository", () => ({
    createAccount: jest.fn(),
    findAccountsByUsernameOrEmail: jest.fn(),
    setChosenUsername: jest.fn(),
}));

const headers = new Headers({ host: "localhost:3100" });
const valid = { username: "alice", password: "Passw0rdx", email: "alice@example.com" };

describe("SIGN_UP_INPUT", () => {
    test("keeps the fields, and reads one that isn't text as empty, which is refused", () => {
        const sent = { email: "a@example.com", password: "Passw0rd", username: "alice" };
        expect(SIGN_UP_INPUT.parse({ ...sent, extra: 1 })).toEqual(sent);
        const empty = { email: "", password: "", username: "" };
        expect(SIGN_UP_INPUT.parse({})).toEqual(empty);
        expect(SIGN_UP_INPUT.parse({ email: 1, password: null, username: ["a"] })).toEqual(empty);
        expect(Object.keys(signUpErrors(empty, [])).sort()).toEqual([
            "email",
            "password",
            "username",
        ]);
    });
});

describe("signUpErrors()", () => {
    test("a valid request with nothing taken has no errors", () => {
        expect(signUpErrors(valid, [])).toEqual({});
    });

    test("username must be non-empty and alphanumeric", () => {
        expect(signUpErrors({ ...valid, username: "" }, [])).toEqual({
            username: "username must be non-empty alphanumeric",
        });
        expect(signUpErrors({ ...valid, username: "al ice" }, [])).toHaveProperty("username");
        expect(signUpErrors({ ...valid, username: "al_ice" }, [])).toHaveProperty("username");
    });

    test("password needs 8 characters with a lowercase, an uppercase and a digit", () => {
        for (const password of ["", "Pass0rd", "password1", "PASSWORD1", "Passwordx"]) {
            expect(signUpErrors({ ...valid, password }, [])).toHaveProperty("password");
        }
    });

    test("email must be an email", () => {
        expect(signUpErrors({ ...valid, email: "" }, [])).toEqual({ email: "invalid email" });
        expect(signUpErrors({ ...valid, email: "alice" }, [])).toEqual({ email: "invalid email" });
    });

    test("a taken email or username is reported", () => {
        expect(signUpErrors(valid, [{ username: "bob", email: valid.email }])).toEqual({
            email: "email already taken",
        });
        expect(signUpErrors(valid, [{ username: "alice", email: "other@example.com" }])).toEqual({
            username: "username already taken",
        });
    });

    test("an email is taken whatever its case: emails are stored in lowercase", () => {
        expect(
            signUpErrors({ ...valid, email: "Alice@Example.com" }, [
                { username: "bob", email: "alice@example.com" },
            ]),
        ).toEqual({ email: "email already taken" });
    });

    test("every problem is reported at once", () => {
        expect(Object.keys(signUpErrors({ username: "", password: "", email: "" }, []))).toEqual([
            "username",
            "password",
            "email",
        ]);
    });
});

describe("createUser()", () => {
    const find = jest.mocked(findAccountsByUsernameOrEmail);
    const create = jest.mocked(createAccount);

    afterEach(() => jest.resetAllMocks());

    test("creates the account when nothing's wrong or taken", async () => {
        find.mockResolvedValue([]);
        create.mockResolvedValue({ id: "account-1" });
        expect(await createUser(valid, headers)).toEqual({ id: "account-1" });
        expect(find).toHaveBeenCalledWith("alice", "alice@example.com");
        expect(create).toHaveBeenCalledWith(valid, headers);
    });

    test("throws the errors, and creates nothing, when the username is taken", async () => {
        find.mockResolvedValue([
            { id: "account-2", username: "alice", email: "other@example.com" },
        ]);
        await expect(createUser(valid, headers)).rejects.toBeInstanceOf(SignUpRefusedError);
        await expect(createUser(valid, headers)).rejects.toMatchObject({
            errors: {
                username: "username already taken",
            },
        });
        expect(create).not.toHaveBeenCalled();
    });

    test("a sign-up at the same time that took the email or username first is reported as taken", async () => {
        find.mockResolvedValue([]);
        create.mockRejectedValueOnce(new AccountTakenError("email"));
        await expect(createUser(valid, headers)).rejects.toMatchObject({
            errors: { email: "email already taken" },
        });
        create.mockRejectedValueOnce(new AccountTakenError("username"));
        await expect(createUser(valid, headers)).rejects.toMatchObject({
            errors: {
                username: "username already taken",
            },
        });
    });

    test("any other failure to create the account is passed on", async () => {
        find.mockResolvedValue([]);
        const failure = new Error("database down");
        create.mockRejectedValue(failure);
        await expect(createUser(valid, headers)).rejects.toBe(failure);
    });
});

describe("chooseUsername()", () => {
    const set = jest.mocked(setChosenUsername);

    afterEach(() => jest.resetAllMocks());

    test("sets it on the account", async () => {
        set.mockResolvedValue("chosen");
        expect(await chooseUsername("account-1", "alice")).toBe("alice");
        expect(set).toHaveBeenCalledWith("account-1", "alice");
    });

    test("refuses what sign-up would, without trying", async () => {
        for (const username of ["", "al ice", 1, undefined]) {
            await expect(chooseUsername("account-1", username)).rejects.toThrow(
                new UsernameRefusedError("username must be non-empty alphanumeric"),
            );
        }
        expect(set).not.toHaveBeenCalled();
    });

    test("says when it's taken, or was chosen before", async () => {
        set.mockResolvedValue("taken");
        await expect(chooseUsername("account-1", "alice")).rejects.toThrow(
            "username already taken",
        );
        set.mockResolvedValue("not pending");
        await expect(chooseUsername("account-1", "alice")).rejects.toThrow(
            "username already chosen",
        );
    });
});

describe("passwordSignUpOpen()", () => {
    test("on prod, accounts are made with Google only: they come with an email Google verified", () => {
        expect(passwordSignUpOpen({ VERCEL_ENV: "production" })).toBe(false);
    });

    test("on previews and local servers, where the tests make their accounts, with a password too", () => {
        expect(passwordSignUpOpen({ VERCEL_ENV: "preview" })).toBe(true);
        expect(passwordSignUpOpen({})).toBe(true);
        expect(passwordSignUpOpen()).toBe(true); // this process: a test, not prod
    });
});
