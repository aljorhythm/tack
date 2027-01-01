import { faker } from "@faker-js/faker";
import type { APIRequestContext } from "@playwright/test";
import { expect } from "@playwright/test";
import * as z from "zod";
import { jsonOf } from "./json";
import { present } from "./present";
import { uniqueEmail } from "./user";

// Signing in with the fake Google (fake-google.mjs). It's in local test servers only: a deployed
// preview has no Google sign-in, since Google needs exact redirect urls (product.md).
export const hasFakeGoogle = /\/\/(localhost|127\.0\.0\.1)/.test(process.env.TEST_HOST ?? "");

export type GooglePerson = { sub: string; email: string; email_verified: boolean; name: string };

export function googlePerson(email = uniqueEmail()): GooglePerson {
    return {
        sub: faker.string.numeric(21),
        email,
        email_verified: true,
        name: faker.person.fullName(),
    };
}

// Where Google sends the browser after `person` agrees, given the Google url tack sent it to.
export function googleAnswer(authorizationUrl: string, person: GooglePerson): string {
    const asked = new URL(authorizationUrl).searchParams;
    const redirectUri = present(asked.get("redirect_uri"));
    const code = { person, challenge: asked.get("code_challenge"), redirectUri };
    const answer = new URL(redirectUri);
    answer.searchParams.set("state", present(asked.get("state")));
    answer.searchParams.set("code", Buffer.from(JSON.stringify(code)).toString("base64url"));
    return answer.href;
}

export const GOOGLE_URL = z.object({ url: z.string() });

// Signs in through the API as `person`; answers the path tack leads to next.
export async function signInWithGoogle(
    request: APIRequestContext,
    person: GooglePerson,
): Promise<string> {
    const started = await request.post("/api/auth/google");
    expect(started.status()).toBe(200);
    const { url } = await jsonOf(started, GOOGLE_URL);
    expect(url).toMatch(/^https:\/\/accounts\.google\.com\//);
    const answer = await request.get(googleAnswer(url, person), { maxRedirects: 0 });
    expect(answer.status()).toBe(302);
    return new URL(present(answer.headers().location), "http://tack").pathname;
}
