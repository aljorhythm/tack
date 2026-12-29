import { randomUUID } from "crypto";
import { faker } from "@faker-js/faker";

export function generatePassword(): string {
    return faker.internet.password() + "Bq6";
}

// An email no other test account has: a preview's database keeps every one ever made, and faker's
// names alone come up again.
export function uniqueEmail(): string {
    return `${randomUUID().slice(-12)}${faker.internet.email()}`;
}

export function usernameFrom(email: string): string {
    return email.replace(/@.*$/, "").replaceAll(/[\W_]/g, "");
}
