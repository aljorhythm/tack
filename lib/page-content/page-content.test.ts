import fetchMock from "jest-fetch-mock";
import { getText, pageText } from "./page-content";

describe("pageText()", () => {
    test("is the body's text, without scripts, styles or other non-text elements", () => {
        const html = `<html><head><title>T</title><script>var head = 1;</script></head><body>
            <script>(function () { localStorage.setItem('uwu', true); })();</script>
            <style>body { color: red; }</style>
            <noscript>Please enable JavaScript</noscript>
            <template><p>hidden</p></template>
            <h1>Thinking in React</h1>
            <p>Start with the mockup.</p>
        </body></html>`;
        const text = pageText(html)!;
        expect(text).toContain("Thinking in React");
        expect(text).toContain("Start with the mockup.");
        for (const leftover of ["localStorage", "color: red", "enable JavaScript", "hidden"]) {
            expect(text).not.toContain(leftover);
        }
    });

    test("keeps paragraphs apart but squeezes runs of blank lines and indentation", () => {
        const html = `<body>
            <p>One</p>


            <p>Two</p>
        </body>`;
        expect(pageText(html)).toBe("One\n\nTwo");
    });

    test("no body, or nothing but whitespace: no text", () => {
        expect(pageText("")).toBeNull();
        expect(pageText("<body>  <script>x()</script>  </body>")).toBeNull();
    });
});

// fetch (and node-fetch) is mocked for every unit test (jest.setup.js).
describe("getText()", () => {
    beforeEach(() => fetchMock.resetMocks());

    test("fetches the url, adding https:// when it has no scheme, and gives its text", async () => {
        fetchMock.mockResponseOnce(
            "<html><body><script>x()</script><p>Hello there</p></body></html>",
        );
        expect(await getText("example.com/page")).toBe("Hello there");
        expect(fetchMock.mock.calls[0][0]).toBe("https://example.com/page");
    });

    test("a page that can't be fetched: null, not an error", async () => {
        fetchMock.mockRejectOnce(new Error("ECONNREFUSED"));
        expect(await getText("https://example.invalid/")).toBeNull();
    });
});
