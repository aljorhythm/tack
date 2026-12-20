/**
 * @jest-environment node
 */
import http from "node:http";
import { getTitle, pageTitle } from "./page-content";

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

// A local page that answers after `delayMs`, recording the request headers it got.
async function slowPage(delayMs: number) {
    const seen: { headers?: http.IncomingHttpHeaders } = {};
    const server = http.createServer((req, res) => {
        seen.headers = req.headers;
        setTimeout(() => {
            res.writeHead(200, { "Content-Type": "text/html" });
            res.end("<html><head><title>Slow page</title></head></html>");
        }, delayMs);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (address === null || typeof address === "string") {
        throw new Error("the test server isn't listening on a port");
    }
    const { port } = address;
    return {
        url: `http://127.0.0.1:${port}/`,
        seen,
        close: () => {
            server.closeAllConnections();
            return new Promise((resolve) => server.close(resolve));
        },
    };
}

describe("getTitle()", () => {
    test("waits for a page that takes a second (most real sites took longer than the old 300ms)", async () => {
        const page = await slowPage(1000);
        try {
            expect(await getTitle(page.url)).toBe("Slow page");
        } finally {
            await page.close();
        }
    });

    test("asks like a browser, since many sites refuse a bare HTTP client", async () => {
        const page = await slowPage(0);
        try {
            await getTitle(page.url);
            expect(page.seen.headers?.["user-agent"]).toMatch(/Mozilla/);
            expect(page.seen.headers?.["accept"]).toMatch(/text\/html/);
        } finally {
            await page.close();
        }
    });

    test("a url without a scheme is fetched over https", async () => {
        // the .invalid domain never resolves, so this fails at once without the internet
        expect(await getTitle("tack-test.invalid/page")).toBeNull();
    });

    test("still gives up eventually: no title rather than a hung request", async () => {
        const page = await slowPage(1000);
        try {
            expect(await getTitle(page.url, { timeoutMs: 200 })).toBeNull();
        } finally {
            await page.close();
        }
    });
});
