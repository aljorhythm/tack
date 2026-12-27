import type { Page } from "@playwright/test";
import { test, expect } from "@playwright/test";
import type { OAuthClientProvider } from "@modelcontextprotocol/client";
import { Client, StreamableHTTPClientTransport, auth } from "@modelcontextprotocol/client";
import { faker } from "@faker-js/faker";
import { signUp } from "../test-helpers/api-user";
import { screenshot } from "../test-helpers/screenshot";
import { googleAnswer, googlePerson, hasFakeGoogle } from "../test-helpers/google";
import { present } from "../test-helpers/present";

// Connecting an app that signs in by itself, as claude.ai does, with the official MCP client's own
// sign-in. The app's callback is on "this computer"; the test answers for it.
const CALLBACK = "http://localhost:47111/callback";

type Saved<K extends "saveTokens" | "saveClientInformation" | "saveDiscoveryState"> = Parameters<
    NonNullable<OAuthClientProvider[K]>
>[0];

function anApp(scope?: string) {
    let client: Saved<"saveClientInformation"> | undefined;
    let tokens: Saved<"saveTokens"> | undefined;
    let discovery: Saved<"saveDiscoveryState"> | undefined;
    let verifier = "";
    const asked: URL[] = [];
    const provider: OAuthClientProvider = {
        redirectUrl: CALLBACK,
        clientMetadata: { client_name: "Test‮ agent", redirect_uris: [CALLBACK], scope },
        clientInformation: () => client,
        saveClientInformation: (saved) => void (client = saved),
        tokens: () => tokens,
        saveTokens: (saved) => void (tokens = saved),
        saveCodeVerifier: (saved) => void (verifier = saved),
        codeVerifier: () => verifier,
        discoveryState: () => discovery,
        saveDiscoveryState: (saved) => void (discovery = saved),
        state: () => "state-1",
        redirectToAuthorization: (url) => void asked.push(url),
    };
    return { provider, asked, token: () => tokens?.access_token ?? "" };
}

const answerFor = (page: Page) =>
    page.route(`${CALLBACK}**`, (route) =>
        route.fulfill({ contentType: "text/html", body: "back in the app" }),
    );

test(
    "someone logged out connects an app: log in, allow it, and it uses tack as them",
    { tag: "@deployed" },
    async ({ page, request, baseURL }, testInfo) => {
        const { email, password, username, token } = await signUp(request);
        const serverUrl = new URL("/api/mcp", baseURL);
        const app = anApp();
        expect(await auth(app.provider, { serverUrl })).toBe("REDIRECT");

        await answerFor(page);
        await page.goto(present(app.asked[0]).href);
        await page.waitForURL(/\/login\?next=/);
        await page.getByRole("textbox", { name: "Email" }).fill(email);
        await page.getByLabel("Password").fill(password);
        await page.getByRole("button", { name: "Login", exact: true }).click();
        await page.waitForURL(/\/oauth\/authorize\?/);

        const main = page.locator("main");
        await expect(
            main.getByRole("heading", { name: "Connect Test agent to tack" }),
        ).toBeVisible();
        await expect(main).toContainText(`@${username}`);
        await expect(main).toContainText("Read tacks and tags");
        await expect(main).toContainText("Add and change tacks");
        await expect(main).toContainText("an app on this computer");
        await screenshot(page, testInfo, "connect-app");
        await main.getByRole("button", { name: "Connect" }).click();
        await page.waitForURL(`${CALLBACK}**`);

        const back = new URL(page.url()).searchParams;
        expect(back.get("state")).toBe("state-1");
        const result = await auth(app.provider, {
            serverUrl,
            authorizationCode: present(back.get("code")),
            iss: present(back.get("iss")),
        });
        expect(result).toBe("AUTHORIZED");

        const client = new Client({ name: "tack's tests", version: "1" });
        await client.connect(
            new StreamableHTTPClientTransport(serverUrl, { authProvider: app.provider }),
        );
        const { tools } = await client.listTools();
        expect(tools.map(({ name }) => name)).toContain("save_link");
        expect((await client.callTool({ name: "list_tags" })).isError).toBeFalsy();
        await client.close();

        // nowhere but /api/mcp
        const elsewhere = await request.get("/api/user", { headers: { token: app.token() } });
        expect(elsewhere.status()).toBe(401);

        // listed in settings, to disconnect
        await page.goto("/settings");
        const row = page.locator(".api-keys").getByRole("listitem");
        await expect(row).toContainText("Test agent");
        await expect(row).toContainText("connected app");
        await screenshot(page, testInfo, "connected-app-settings");
        page.once("dialog", (dialog) => dialog.accept());
        await row.getByRole("button", { name: "Disconnect Test agent" }).click();
        await expect(row).toHaveCount(0);
        const gone = await request.post("/api/mcp", {
            headers: { authorization: `Bearer ${app.token()}` },
            data: {},
        });
        expect(gone.status()).toBe(401);
        expect(token).not.toBe(app.token());
    },
);

test(
    "saying no goes back to the app without a code",
    { tag: "@deployed" },
    async ({ page, request, baseURL }) => {
        const { email, password } = await signUp(request);
        await page.request.post("/api/token", { data: { email, password } });
        const app = anApp("tacks:read");
        await auth(app.provider, { serverUrl: new URL("/api/mcp", baseURL), scope: "tacks:read" });

        await answerFor(page);
        await page.goto(present(app.asked[0]).href);
        await expect(page.locator("main")).toContainText("Read tacks and tags");
        await expect(page.locator("main")).not.toContainText("Add and change tacks");
        await page.getByRole("button", { name: "Cancel" }).click();
        await page.waitForURL(`${CALLBACK}**`);
        const back = new URL(page.url()).searchParams;
        expect(back.get("error")).toBe("access_denied");
        expect(back.get("code")).toBeNull();
    },
);

test("someone new signs in with Google on the way, and still gets to say yes", async ({
    page,
    baseURL,
}) => {
    test.skip(!hasFakeGoogle, "the fake Google is in local test servers only");
    const person = googlePerson();
    await page.route("https://accounts.google.com/**", (route) =>
        route.fulfill({
            contentType: "text/html",
            body: `<script>location.replace(${JSON.stringify(
                googleAnswer(route.request().url(), person),
            )})</script>`,
        }),
    );
    const app = anApp();
    await auth(app.provider, { serverUrl: new URL("/api/mcp", baseURL) });
    await page.goto(present(app.asked[0]).href);
    await page.getByRole("button", { name: "Sign in with Google" }).click();
    await page.waitForURL(/\/login\/username/);
    await page.getByRole("textbox", { name: "Username" }).fill(faker.string.alphanumeric(12));
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL(/\/oauth\/authorize\?/);
    await expect(page.getByRole("button", { name: "Connect" })).toBeVisible();
});
