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

    test("is the page's main part when it has one, without the menus around it", () => {
        const html = `<body><div>Home About</div><main><p>The article.</p></main>
            <div>Follow us</div></body>`;
        expect(pageText(html)).toBe("The article.");
    });

    test("with no main part, is the article, if there's just one", () => {
        const article = "<article><p>The article.</p></article>";
        expect(pageText(`<body><div>Home</div>${article}</body>`)).toBe("The article.");
        expect(pageText(`<body><div>Home</div>${article}${article}</body>`)).toContain("Home");
    });

    test("leaves out menus and the page's footer wherever they are", () => {
        const html = `<body><nav>Home About</nav><p>The article.</p><footer>Follow us</footer></body>`;
        expect(pageText(html)).toBe("The article.");
    });

    test("a page with its text only in those parts still has its text", () => {
        expect(pageText("<body><main></main><nav>Home</nav><p>Hello</p></body>")).toBe("Hello");
        expect(pageText("<body><nav>Home</nav></body>")).toBe("Home");
    });

    test("no body, or nothing but whitespace: no text", () => {
        expect(pageText("")).toBeNull();
        expect(pageText("<body>  <script>x()</script>  </body>")).toBeNull();
    });
});
