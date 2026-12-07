import validator from "validator";
import { createAccount, findAccountsByUsernameOrEmail } from "./account-repository";
import { isValidPassword } from "./password";

// Signing up: checks the username, password and email, and that neither is taken.
export type CreateUserRequest = {
    email: string;
    password: string;
    username: string;
};

export async function createUser(userRequest: CreateUserRequest): Promise<{ id: string } | null> {
    const errors: { [key: string]: string } = {};
    if (!userRequest.username || !validator.isAlphanumeric(userRequest.username)) {
        errors["username"] = "username must be non-empty alphanumeric";
    }
    if (!isValidPassword(userRequest.password)) {
        errors["password"] =
            "password must be at least 8 characters long, contain 1 lowercase, 1 uppercase and 1 digit";
    }
    if (!userRequest.email || !validator.isEmail(userRequest.email)) {
        errors["email"] = "invalid email";
    }

    const accounts = await findAccountsByUsernameOrEmail(userRequest.username, userRequest.email);
    if (accounts.length > 0) {
        for (const user of accounts) {
            if (user.email === userRequest.email) {
                errors["email"] = "email already taken";
            }
            if (user.username === userRequest.username) {
                errors["username"] = "username already taken";
            }
        }
    }

    if (Object.keys(errors).length > 0) {
        throw { ...errors };
    }
    return await createAccount(userRequest);
}
