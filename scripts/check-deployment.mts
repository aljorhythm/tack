// Is this deployment of tack working? About a dozen requests that only read, and make no account:
// scripts/pre-deploy.mts runs it on each new build before the build is live; main.yml on prod's public
// address after; tagpin-e2e on the local build, so a change that breaks a check shows on its PR. Why:
// docs/adr/0005-lean-deploys-on-railway.md.
//
//   node scripts/check-deployment.mts <url> [--sha <commit>] [--database <name>] [--google] [--wait <seconds>]
//
//   --sha       the commit it must report
//   --database  the database it must use (docs/adr/0003)
//   --google    the login page must offer "Sign in with Google"
//   --wait      how long to go on trying while something fails (default 30)
//
// Everything it asks for must stay safe to ask of prod: a build that isn't live yet already uses
// prod's database. CI logs are public, so it prints statuses, never an answer's body.
import { parseArgs } from "node:util";

const { values: options, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        sha: { type: "string" },
        database: { type: "string" },
        google: { type: "boolean", default: false },
        wait: { type: "string", default: "30" },
    },
});
const wait = Number(options.wait);
if (positionals.length !== 1 || !URL.canParse(positionals[0] ?? "") || !(wait >= 0)) {
    console.error(
        "usage: check-deployment.mts <url> [--sha <commit>] [--database <name>] [--google] [--wait <seconds>]",
    );
    process.exit(2);
}
const base = new URL(positionals[0] ?? "").origin;

type Answer = { status: number; headers: Headers; text: string };

async function get(path: string, init: RequestInit = {}): Promise<Answer> {
    const response = await fetch(new URL(path, base), {
        ...init,
        redirect: "manual",
        signal: AbortSignal.timeout(20_000),
    });
    const text = await response.text();
    return { status: response.status, headers: response.headers, text };
}

function expect(what: string, actual: unknown, expected: unknown) {
    if (actual !== expected) {
        throw new Error(`${what} is ${String(actual)}, not ${String(expected)}`);
    }
}

function json(answer: Answer): Record<string, unknown> {
    let body: unknown;
    try {
        body = JSON.parse(answer.text);
    } catch {
        throw new Error(`HTTP ${answer.status}, and the answer isn't JSON`);
    }
    if (typeof body !== "object" || body === null) throw new Error("the answer isn't an object");
    return body as Record<string, unknown>;
}

async function page(path: string, text: string): Promise<Answer> {
    const answer = await get(path);
    expect("the status", answer.status, 200);
    if (!answer.text.includes(text)) throw new Error(`the page doesn't say "${text}"`);
    return answer;
}

async function refused(path: string, status: number, init: RequestInit = {}) {
    const answer = await get(path, init);
    expect("the status", answer.status, status);
    // tack's own refusal, not the host's
    expect("the answer's error", typeof json(answer).error, "string");
}

const checks: [string, () => Promise<void>][] = [
    [
        "health: the database answers, and it's the right commit and database",
        async () => {
            const answer = await get("/api/health");
            expect("the status", answer.status, 200);
            const { mongodb, database, version } = json(answer);
            expect("mongodb", mongodb, "OK");
            if (options.database) expect("the database", database, options.database);
            const { sha } = (version ?? {}) as { sha?: unknown };
            if (options.sha) expect("the commit", sha, options.sha);
        },
    ],
    [
        "the home page, its security headers, and a script it loads",
        async () => {
            const { headers, text } = await page("/", "tagpin");
            expect("X-Frame-Options", headers.get("x-frame-options"), "DENY");
            expect("X-Content-Type-Options", headers.get("x-content-type-options"), "nosniff");
            const script = /<script[^>]+src="(\/_next\/static\/[^"]+\.js)"/.exec(text)?.[1];
            if (!script) throw new Error("the page loads no script");
            expect("the script's status", (await get(script)).status, 200);
        },
    ],
    ["the docs page", async () => void (await page("/docs", "/api/tack"))],
    [
        options.google ? "the login page, with Google sign-in" : "the login page",
        async () => void (await page("/login", options.google ? "Sign in with Google" : "Email")),
    ],
    ["not logged in: no account", () => refused("/api/user", 401)],
    ["not logged in: no tacks", () => refused("/api/tack/tacks", 401)],
    // looked up in the database
    [
        "a made-up API key is refused",
        () =>
            refused("/api/tack/tacks", 401, {
                headers: { token: "tack_check-deployment-made-this-up" },
            }),
    ],
    // checked with the secret that signs tokens
    [
        "a made-up token is refused",
        () => refused("/api/tack/tacks", 401, { headers: { token: "tackt_bWFkZQ.dXA" } }),
    ],
    // refused for having no email, before anything is counted or looked up. A 403 would mean the proxy
    // changes the Host header, so tack takes its own pages for another site's, and nobody can log in
    [
        "a login from tack's own page isn't taken for another site's",
        () =>
            refused("/api/token", 400, {
                method: "POST",
                headers: { origin: base, "content-type": "application/json" },
                body: "{}",
            }),
    ],
    ["an endpoint that doesn't exist", () => refused("/api/no-such-endpoint", 404)],
    [
        "how an app connects (OAuth) names this address",
        async () => {
            const answer = await get("/.well-known/oauth-authorization-server");
            expect("the status", answer.status, 200);
            expect("the issuer", json(answer).issuer, base);
        },
    ],
    [
        "the skill for agents",
        async () => {
            const answer = await get("/.well-known/agent-skills/index.json");
            expect("the status", answer.status, 200);
            expect("skills is a list", Array.isArray(json(answer).skills), true);
        },
    ],
];

async function problemOf(check: () => Promise<void>): Promise<string | null> {
    try {
        await check();
        return null;
    } catch (error) {
        // fetch says only "fetch failed": why is in its cause
        const cause = (error as { cause?: { code?: string } }).cause?.code;
        const message = error instanceof Error ? error.message : String(error);
        return cause ? `${message} (${cause})` : message;
    }
}

console.log(`checking ${base}`);
const until = Date.now() + wait * 1000;
let said = "";
for (;;) {
    const inTime = Date.now() < until;
    const results: string[] = [];
    let failed = 0;
    // From the first each time: right after a deploy, some answers can still come from the build
    // before. While there's time, one failure is enough to wait; the last time, all are reported.
    for (const [name, check] of checks) {
        const problem = await problemOf(check);
        results.push(problem === null ? `ok      ${name}` : `FAILED  ${name}: ${problem}`);
        if (problem !== null) failed++;
        if (failed > 0 && inTime) break;
    }
    if (failed > 0 && inTime) {
        const now = `not yet: ${results.at(-1)?.slice(8)}`;
        if (now !== said) console.log(now);
        said = now;
        await new Promise((resolve) => setTimeout(resolve, 5000));
        continue;
    }
    console.log(results.join("\n"));
    process.exitCode = failed > 0 ? 1 : 0;
    break;
}
