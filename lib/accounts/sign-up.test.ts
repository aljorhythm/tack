/**
 * @jest-environment node
 */
import { signUpErrors } from "./sign-up";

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
