export type UserType = {
    id: string;
    email: string;
    username: string;
};

export type SignUpResponse = {
    errors: { [key: string]: string };
    id?: string;
};

export const EMAIL_TAKEN = "email already taken";
export const USERNAME_TAKEN = "username already taken";

// Creating an account failed because another account has this email or username: two sign-ups
// at the same time both passed the check, and the database's unique index stopped the second.
export class AccountTakenError extends Error {
    constructor(readonly field: "email" | "username") {
        super(`${field} already taken`);
    }
}
