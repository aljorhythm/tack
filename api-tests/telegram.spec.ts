import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "@playwright/test";
import * as z from "zod";
import { TACK_JSON } from "../lib/tacks/tack";
import { TELEGRAM_LINK } from "../lib/web/login-link";
import { signUp } from "../test-helpers/api-user";
import { jsonOf } from "../test-helpers/json";
import { present } from "../test-helpers/present";
import sites from "../test-helpers/test-sites";
import { botAnswer, newTelegramId, sendToBot } from "../test-helpers/telegram";

// "Connect Telegram", in settings: a link that opens the bot, whose Start sends a code back to us.
async function startMessage(request: APIRequestContext, token: string) {
    const made = await request.post("/api/telegram", { headers: { token } });
    const url = new URL((await jsonOf(made, TELEGRAM_LINK)).url);
    expect(url.origin + url.pathname).toBe("https://t.me/tagpin_preview_bot");
    return `/start ${url.searchParams.get("start")}`;
}

test("open the bot from settings and press Start: your Telegram is connected", async ({
    request,
}) => {
    const { token, username } = await signUp(request);
    const ana = newTelegramId();
    const start = await startMessage(request, token);
    expect(await botAnswer(request, ana, start)).toContain(`@${username}`);
    // and it stays so
    expect(await botAnswer(request, ana, "/start")).toContain(`@${username}`);
});

test("a code works once, and a Telegram stays with its account until disconnected", async ({
    request,
}) => {
    const ana = await signUp(request);
    const phone = newTelegramId();
    const start = await startMessage(request, ana.token);
    await botAnswer(request, phone, start);
    expect(await botAnswer(request, newTelegramId(), start)).toContain("doesn't work any more");

    // someone else's link, pressed on that phone
    const eve = await signUp(request);
    const eves = await startMessage(request, eve.token);
    expect(await botAnswer(request, phone, eves)).toContain(
        `already connected to @${ana.username}`,
    );

    const gone = await request.delete("/api/telegram", { headers: { token: ana.token } });
    expect(gone.status()).toBe(204);
    expect(await botAnswer(request, phone, "/start")).toContain("press Connect Telegram");
});

test("share a page to the bot, with a comment: it's pinned with the comment as tags", async ({
    request,
}) => {
    const { token } = await signUp(request);
    const phone = newTelegramId();
    const site = sites[0];
    // not connected: nothing to save it to
    expect(await botAnswer(request, phone, site.url)).toContain("press Connect Telegram");

    await botAnswer(request, phone, await startMessage(request, token));
    expect(await botAnswer(request, phone, "hello")).toContain("Send a link");
    // an iPhone sends the page, then the comment by itself
    expect(await botAnswer(request, phone, site.url)).toContain("Pinned");
    expect(await botAnswer(request, phone, "Test tags")).toBe("Tagged test tags.");

    const response = await request.get("/api/tack/tacks", { headers: { token } });
    const tacks = await jsonOf(response, z.array(TACK_JSON));
    expect(tacks.map(({ url, title, tags }) => ({ url, title, tags }))).toEqual([
        { url: site.url, title: site.title, tags: ["test", "tags"] },
    ]);
});

test("a telegram code can't log anyone in", async ({ request, playwright, baseURL }) => {
    const { token } = await signUp(request);
    const code = (await startMessage(request, token)).replace("/start ", "");
    const other = await playwright.request.newContext({ baseURL: present(baseURL) });
    await other.post("/api/login-links/use", { form: { code }, maxRedirects: 0 });
    expect((await other.get("/api/user")).status()).toBe(401);
    await other.dispose();
});

test("logged out, you can't connect or disconnect", async ({ request }) => {
    expect((await request.post("/api/telegram")).status()).toBe(401);
    expect((await request.delete("/api/telegram")).status()).toBe(401);
});

test("only Telegram is listened to, and only in your own chat with the bot", async ({
    request,
}) => {
    const someone = newTelegramId();
    const forged = await sendToBot(request, someone, "/start", { secret: "0".repeat(64) });
    expect(forged.status()).toBe(401);
    const group = await sendToBot(request, someone, "/start", { chat: "group" });
    expect(group.status()).toBe(200);
    expect(await group.json()).toEqual({});
});
