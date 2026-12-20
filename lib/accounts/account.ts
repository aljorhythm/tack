export type UserType = {
    id: string;
    email: string;
    username: string;
    // made with Google, username still to be chosen (lib/identity/google.ts)
    usernamePending?: boolean;
};

export type SignUpResponse = {
    errors: { [key: string]: string };
    id?: string;
};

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
