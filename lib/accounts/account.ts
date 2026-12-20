import * as z from "zod";

export const USER = z.object({
    id: z.string(),
    email: z.string(),
    username: z.string(),
    // made with Google, username still to be chosen (lib/identity/google.ts)
    usernamePending: z.boolean().optional(),
});
export type UserType = z.infer<typeof USER>;

// A sign-up's answer: the new account's id, or what's wrong, by field.
export const SIGN_UP_RESPONSE = z.object({
    errors: z.record(z.string(), z.string()),
    id: z.string().optional(),
});
export type SignUpResponse = z.infer<typeof SIGN_UP_RESPONSE>;

// A login's answer: the session token, for API clients to send in a `token` header.
export const TOKEN_RESPONSE = z.object({ token: z.string() });
export type TokenResponse = z.infer<typeof TOKEN_RESPONSE>;

export const EMAIL_TAKEN = "email already taken";
export const USERNAME_INVALID = "username must be non-empty alphanumeric";
export const USERNAME_TAKEN = "username already taken";

// A sign-up refused: what's wrong, by field (email, username, password).
export class SignUpRefusedError extends Error {
    constructor(readonly errors: { [field: string]: string }) {
        super("sign-up refused");
    }
}

// A username can't be chosen: the message says why.
export class UsernameRefusedError extends Error {}

// Creating an account failed because another account has this email or username: two sign-ups
// at the same time both passed the check, and the database's unique index stopped the second.
export class AccountTakenError extends Error {
    constructor(readonly field: "email" | "username") {
        super(`${field} already taken`);
    }
}
