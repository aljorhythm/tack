/**
 * @jest-environment node
 */
import { AccountTakenError } from "./account";
import { createAccount, findAccountsByUsernameOrEmail } from "./account-repository";
import { createUser, signUpErrors } from "./sign-up";

jest.mock("./account-repository");

const valid = { username: "alice", password: "Passw0rdx", email: "alice@example.com" };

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
        expect(await createUser(valid)).toEqual({ id: "account-1" });
        expect(find).toHaveBeenCalledWith("alice", "alice@example.com");
        expect(create).toHaveBeenCalledWith(valid);
    });

    test("throws the errors, and creates nothing, when the username is taken", async () => {
        find.mockResolvedValue([
            { id: "account-2", username: "alice", email: "other@example.com" },
        ]);
        await expect(createUser(valid)).rejects.toEqual({ username: "username already taken" });
        expect(create).not.toHaveBeenCalled();
    });

    test("a sign-up at the same time that took the email or username first is reported as taken", async () => {
        find.mockResolvedValue([]);
        create.mockRejectedValueOnce(new AccountTakenError("email"));
        await expect(createUser(valid)).rejects.toEqual({ email: "email already taken" });
        create.mockRejectedValueOnce(new AccountTakenError("username"));
        await expect(createUser(valid)).rejects.toEqual({ username: "username already taken" });
    });

    test("any other failure to create the account is passed on", async () => {
        find.mockResolvedValue([]);
        const failure = new Error("database down");
        create.mockRejectedValue(failure);
        await expect(createUser(valid)).rejects.toBe(failure);
    });
});
