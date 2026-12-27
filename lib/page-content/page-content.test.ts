import { pageText } from "./page-content";
import { present } from "../../test-helpers/present";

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
        const text = present(pageText(html));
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
