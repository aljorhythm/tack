/**
 * @jest-environment node
 */
import http from "node:http";
import { getText, getTitle, pageTitle } from "./page-content";

describe("pageTitle()", () => {
    test("the <title>, with its whitespace trimmed and collapsed", () => {
        expect(
            pageTitle("<html><head><title>\n   Thinking   in\n React  </title></head></html>"),
        ).toBe("Thinking in React");
    });

    test("falls back to og:title when there's no <title> text", () => {
        const html = `<head><title> </title><meta property="og:title" content="A video"></head>`;
        expect(pageTitle(html)).toBe("A video");
    });

    test("decodes entities, and a &nbsp; counts as whitespace", () => {
        expect(pageTitle("<title>Tom&nbsp;&amp;&nbsp;Jerry&nbsp;</title>")).toBe("Tom & Jerry");
        const html = `<meta property="og:title" content=" Tom &amp;\n Jerry ">`;
        expect(pageTitle(html)).toBe("Tom & Jerry");
    });

    test("no title at all: null", () => {
        expect(pageTitle("<html><body>hi</body></html>")).toBeNull();
    });
});

type Answer = { status?: number; headers?: Record<string, string>; body?: string };

// A page on this machine that answers after `delayMs`, recording the request headers it got.
async function localPage(answerTo: (path: string) => Answer, delayMs = 0) {
    const seen: { headers?: http.IncomingHttpHeaders } = {};
    const server = http.createServer((req, res) => {
        seen.headers = req.headers;
        const answer = answerTo(req.url ?? "/");
        setTimeout(() => {
            res.writeHead(answer.status ?? 200, {
                "Content-Type": "text/html",
                ...answer.headers,
            });
            res.end(
                answer.body ??
                    "<html><head><title>Local page</title></head><body>Its text</body></html>",
            );
        }, delayMs);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (address === null || typeof address === "string") {
        throw new Error("the test server isn't listening on a port");
    }
    const origin = `http://127.0.0.1:${address.port}`;
    return {
        origin,
        url: `${origin}/`,
        seen,
        close: () => {
            server.closeAllConnections();
            return new Promise((resolve) => server.close(resolve));
        },
    };
}

async function withPage<T>(
    answer: Answer | ((path: string) => Answer),
    check: (page: Awaited<ReturnType<typeof localPage>>) => Promise<T>,
    delayMs = 0,
): Promise<T> {
    const page = await localPage(typeof answer === "function" ? answer : () => answer, delayMs);
    try {
        return await check(page);
    } finally {
        await page.close();
    }
}

describe("getTitle()", () => {
    test("waits for a page that takes a second (most real sites took longer than the old 300ms)", async () => {
        await withPage(
            {},
            async (page) => {
                expect(await getTitle(page.url, { ownOrigin: page.origin })).toBe("Local page");
            },
            1000,
        );
    });

    test("asks like a browser, since many sites refuse a bare HTTP client", async () => {
        await withPage({}, async (page) => {
            await getTitle(page.url, { ownOrigin: page.origin });
            expect(page.seen.headers?.["user-agent"]).toMatch(/Mozilla/);
            expect(page.seen.headers?.["accept"]).toMatch(/text\/html/);
        });
    });

    test("a url without a scheme is fetched over https", async () => {
        // the .invalid domain never resolves, so this fails at once without the internet
        expect(await getTitle("tack-test.invalid/page")).toBeNull();
    });

    test("an error page (404) has no title, not the error page's", async () => {
        await withPage({ status: 404 }, async (page) => {
            expect(await getTitle(page.url, { ownOrigin: page.origin })).toBeNull();
        });
    });

    test("a huge file isn't read to its end: no title", async () => {
        const body = `<title>Huge</title>${"x".repeat(11 * 1024 * 1024)}`;
        await withPage({ body }, async (page) => {
            expect(await getTitle(page.url, { ownOrigin: page.origin })).toBeNull();
        });
    });

    test("still gives up eventually: no title rather than a hung request", async () => {
        await withPage(
            {},
            async (page) => {
                expect(
                    await getTitle(page.url, { ownOrigin: page.origin, timeoutMs: 200 }),
                ).toBeNull();
            },
            1000,
        );
    });
});

describe("only public pages are fetched, and tack's own", () => {
    test("a page on this machine isn't fetched, unless it's on tack's own origin", async () => {
        await withPage({}, async (page) => {
            expect(await getTitle(page.url)).toBeNull();
            expect(await getText(page.url)).toBeNull();
            expect(await getTitle(page.url, { ownOrigin: "http://127.0.0.1:1" })).toBeNull();
            expect(await getTitle(page.url, { ownOrigin: page.origin })).toBe("Local page");
        });
    });

    test("an internal address is refused however it's written", async () => {
        for (const url of [
            "http://localhost:1/",
            "http://[::1]:1/",
            "http://0x7f000001:1/",
            "http://169.254.169.254/latest/meta-data/",
        ]) {
            expect([url, await getTitle(url, { timeoutMs: 200 })]).toEqual([url, null]);
        }
    });

    test("a url that can't be parsed: no page, not an error", async () => {
        expect(await getTitle("http://")).toBeNull();
    });

    test("only http and https", async () => {
        expect(await getTitle("file:///etc/hostname")).toBeNull();
        expect(await getText("ftp://example.invalid/")).toBeNull();
    });

    test("a redirect is followed while it stays on allowed pages", async () => {
        await withPage({}, async (target) => {
            await withPage(
                { status: 302, headers: { Location: `${target.url}` } },
                async (page) => {
                    // the target is another server on this machine: not tack's own, so refused
                    expect(await getTitle(page.url, { ownOrigin: page.origin })).toBeNull();
                    expect(target.seen.headers).toBeUndefined();
                },
            );
        });
        const movedOnce = (path: string): Answer =>
            path === "/moved" ? {} : { status: 301, headers: { Location: "/moved" } };
        await withPage(movedOnce, async (page) => {
            expect(await getTitle(page.url, { ownOrigin: page.origin })).toBe("Local page");
        });
    });

    test("too many redirects: no page", async () => {
        await withPage({ status: 302, headers: { Location: "/again" } }, async (page) => {
            expect(await getTitle(page.url, { ownOrigin: page.origin })).toBeNull();
        });
    });
});

describe("getText()", () => {
    test("the page's text", async () => {
        await withPage({}, async (page) => {
            expect(await getText(page.url, { ownOrigin: page.origin })).toBe("Its text");
        });
    });
});
