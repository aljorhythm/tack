import validator from "validator";
import * as z from "zod";
import {
    AccountTakenError,
    SignUpRefusedError,
    EMAIL_TAKEN,
    USERNAME_INVALID,
    USERNAME_TAKEN,
    UsernameRefusedError,
} from "./account";
import {
    createAccount,
    findAccountsByUsernameOrEmail,
    setChosenUsername,
} from "./account-repository";
import { isValidPassword } from "./password";
import { hostedAs } from "../shared/hosted-as";
import type { HostedAs } from "../shared/hosted-as";

// Signing up: checks the username, password and email, and that neither is taken.
// A field that isn't text (or is missing) is read as empty, which the checks below refuse.
export const SIGN_UP_INPUT = z.object({
    email: z.string().catch(""),
    password: z.string().catch(""),
    username: z.string().catch(""),
});
export type CreateUserRequest = z.infer<typeof SIGN_UP_INPUT>;

type SignUpErrors = { [field: string]: string };

const isValidUsername = (username: unknown): username is string =>
    typeof username === "string" && validator.isAlphanumeric(username);

// The rule: every problem with the request at once, given the accounts that share its username or email.
export function signUpErrors(
    request: CreateUserRequest,
    existing: { username: string; email: string }[],
): SignUpErrors {
    const errors: SignUpErrors = {};
    if (!isValidUsername(request.username)) {
        errors["username"] = USERNAME_INVALID;
    }
    if (!isValidPassword(request.password)) {
        errors["password"] =
            "password must be at least 8 characters long, contain 1 lowercase, 1 uppercase and 1 digit";
    }
    if (!request.email || !validator.isEmail(request.email)) {
        errors["email"] = "invalid email";
    }
    for (const account of existing) {
        if (request.email && account.email === request.email.toLowerCase()) {
            errors["email"] = EMAIL_TAKEN;
        }
        if (account.username === request.username) {
            errors["username"] = USERNAME_TAKEN;
        }
    }
    return errors;
}

// Signing up with a password: not on prod, where accounts are made with Google only, so each comes
// with an email Google verified (product.md, 2026-12-22). Previews and local servers keep it: the
// tests make their accounts that way, and previews have no Google sign-in.
export function passwordSignUpOpen(hosted: HostedAs = hostedAs()): boolean {
    return hosted !== "production";
}

// `headers` are the sign-up request's: Better Auth reads the host from them.
export async function createUser(
    userRequest: CreateUserRequest,
    headers: Headers,
): Promise<{ id: string } | null> {
    const existing = await findAccountsByUsernameOrEmail(userRequest.username, userRequest.email);
    const errors = signUpErrors(userRequest, existing);
    if (Object.keys(errors).length > 0) {
        throw new SignUpRefusedError(errors);
    }
    try {
        return await createAccount(userRequest, headers);
    } catch (e) {
        if (e instanceof AccountTakenError) {
            throw new SignUpRefusedError({ [e.field]: e.message });
        }
        throw e;
    }
}

// Choosing the username of an account made with Google: the same rules as signing up, once.
export async function chooseUsername(id: string, username: unknown): Promise<string> {
    if (!isValidUsername(username)) {
        throw new UsernameRefusedError(USERNAME_INVALID);
    }
    const result = await setChosenUsername(id, username);
    if (result !== "chosen") {
        throw new UsernameRefusedError(
            result === "taken" ? USERNAME_TAKEN : "username already chosen",
        );
    }
    return username;
}
