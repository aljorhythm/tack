import validator from "validator";
import { AccountTakenError, EMAIL_TAKEN, USERNAME_TAKEN } from "./account";
import { createAccount, findAccountsByUsernameOrEmail } from "./account-repository";
import { isValidPassword } from "./password";

// Signing up: checks the username, password and email, and that neither is taken.
export type CreateUserRequest = {
    email: string;
    password: string;
    username: string;
};

type SignUpErrors = { [field: string]: string };

// The rule: every problem with the request at once, given the accounts that share its username or email.
export function signUpErrors(
    request: CreateUserRequest,
    existing: { username: string; email: string }[],
): SignUpErrors {
    const errors: SignUpErrors = {};
    if (!request.username || !validator.isAlphanumeric(request.username)) {
        errors["username"] = "username must be non-empty alphanumeric";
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

// `headers` are the sign-up request's: Better Auth reads the host from them.
export async function createUser(
    userRequest: CreateUserRequest,
    headers: Headers,
): Promise<{ id: string } | null> {
    const existing = await findAccountsByUsernameOrEmail(userRequest.username, userRequest.email);
    const errors = signUpErrors(userRequest, existing);
    if (Object.keys(errors).length > 0) {
        throw { ...errors };
    }
    try {
        return await createAccount(userRequest, headers);
    } catch (e) {
        if (e instanceof AccountTakenError) {
            throw { [e.field]: e.message };
        }
        throw e;
    }
}
