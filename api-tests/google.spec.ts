import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import { faker } from "@faker-js/faker";
import * as z from "zod";
import { USER } from "../lib/accounts/account";
import { ERROR } from "../lib/shared/error-message";
import { signUp } from "../test-helpers/api-user";
import { jsonOf } from "../test-helpers/json";
import type { GooglePerson } from "../test-helpers/google";
import { googleAnswer, googlePerson, hasFakeGoogle } from "../test-helpers/google";

test.skip(!hasFakeGoogle, "the fake Google is in local test servers only");

async function signInWithGoogle(request: APIRequestContext, person: GooglePerson) {
    const started = await request.post("/api/auth/google");
    expect(started.status()).toBe(200);
    const { url } = await jsonOf(started, GOOGLE_URL);
    expect(url).toMatch(/^https:\/\/accounts\.google\.com\//);
    const answer = await request.get(googleAnswer(url, person), { maxRedirects: 0 });
    expect(answer.status()).toBe(302);
    return new URL(answer.headers().location, "http://tack").pathname;
}

const GOOGLE_URL = z.object({ url: z.string() });
const me = async (request: APIRequestContext) => await jsonOf(await request.get("/api/user"), USER);
const choose = (request: APIRequestContext, username: unknown) =>
    request.post("/api/user/username", { data: { username } });

test("someone new gets an account, and chooses its username once", async ({ request }) => {
    const person = googlePerson();
    expect(await signInWithGoogle(request, person)).toBe("/login/username");
    expect(await me(request)).toMatchObject({
        email: person.email.toLowerCase(),
        usernamePending: true,
    });
    // every page leads to choosing one
    const home = await request.get("/", { maxRedirects: 0 });
    expect(home.headers().location).toBe("/login/username");

    const username = faker.string.alphanumeric(14);
    expect((await choose(request, username)).status()).toBe(200);
    const { id, ...chosen } = await me(request);
    expect(chosen).toEqual({ email: person.email.toLowerCase(), username });
    // home is your tacks now, not choosing a username
    const homeAfter = await request.get("/", { maxRedirects: 0 });
    expect(homeAfter.headers().location).toBe(`/profile/${username}`);
    expect((await choose(request, faker.string.alphanumeric(14))).status()).toBe(400);

    // next time: the same account, straight in
    await request.post("/api/auth/sign-out", { data: {}, headers: { origin: origin() } });
    expect((await request.get("/api/user")).status()).toBe(401);
    expect(await signInWithGoogle(request, person)).toBe("/");
    expect((await me(request)).id).toBe(id);
});

const origin = () => new URL(process.env.TEST_HOST!).origin;

test("a username that's taken or isn't one is refused", async ({ request, playwright }) => {
    const other = await playwright.request.newContext({ baseURL: origin() });
    const { username: taken } = await signUp(other);
    await other.dispose();
    await signInWithGoogle(request, googlePerson());
    for (const username of [taken, "", "two words", 1, undefined]) {
        const response = await choose(request, username);
        expect(response.status(), String(username)).toBe(400);
        expect((await jsonOf(response, ERROR)).error).toMatch(/^username /);
    }
});

test("the email of an account with a password signs in to that account, which keeps its password", async ({
    request,
    playwright,
}) => {
    const browser = await playwright.request.newContext({ baseURL: origin() });
    const { email, password, username } = await signUp(browser);
    await browser.dispose();
    expect(await signInWithGoogle(request, googlePerson(email))).toBe("/");
    expect((await me(request)).username).toBe(username);
    expect((await request.post("/api/token", { data: { email, password } })).status()).toBe(200);
});

test("an email Google hasn't verified doesn't open that account", async ({
    request,
    playwright,
}) => {
    const browser = await playwright.request.newContext({ baseURL: origin() });
    const { email } = await signUp(browser);
    await browser.dispose();
    const stranger = { ...googlePerson(email), email_verified: false };
    expect(await signInWithGoogle(request, stranger)).toBe("/login");
    expect((await request.get("/api/user")).status()).toBe(401);
});

test("an answer tack didn't ask for is refused", async ({ request, playwright }) => {
    const { url } = await jsonOf(await request.post("/api/auth/google"), GOOGLE_URL);
    const otherBrowser = await playwright.request.newContext({ baseURL: origin() });
    const answer = await otherBrowser.get(googleAnswer(url, googlePerson()), { maxRedirects: 0 });
    expect(new URL(answer.headers().location, "http://tack").pathname).toBe("/login");
    expect((await otherBrowser.get("/api/user")).status()).toBe(401);
    await otherBrowser.dispose();
});
