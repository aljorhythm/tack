import { fireEvent, render } from "@testing-library/react";
import type { VersionDisplay } from "./app-version";
import { describeVersion } from "./app-version";
import { COMMAND_DETAIL, Command } from "./command";
import Layout from "./layout";
import { present } from "../test-helpers/present";

jest.mock("./app-version", () => ({
    buildVersion: { sha: null, builtAt: null },
    describeVersion: jest.fn(() => ({ sha: null, href: null, builtAgo: null, builtAt: null })),
}));

jest.mock(
    "./navbar",
    () =>
        function MockNavbar() {
            return <nav>navbar</nav>;
        },
);

describe("Layout", () => {
    const footer = (version: VersionDisplay) => {
        jest.mocked(describeVersion).mockReturnValue(version);
        return present(render(<Layout>page</Layout>).container.querySelector(".app-version"));
    };

    test("shows the page between the navbar and the footer", () => {
        const rendered = render(<Layout>the page</Layout>);
        expect(rendered.getByRole("main")).toHaveTextContent("the page");
        expect(rendered.getByRole("navigation")).toBeVisible();
    });

    test("the footer links the commit and says when it was built", () => {
        const shown = footer({
            sha: "abc1234",
            href: "https://github.com/aljorhythm/tagpin/commit/abc1234",
            builtAgo: "2 hours ago",
            builtAt: "2026-12-11T00:00:00.000Z",
        });
        expect(shown).toHaveTextContent("abc1234 · built 2 hours ago");
        expect(shown.querySelector("a")).toHaveAttribute(
            "href",
            "https://github.com/aljorhythm/tagpin/commit/abc1234",
        );
        expect(shown.querySelector("time")).toHaveAttribute("dateTime", "2026-12-11T00:00:00.000Z");
    });

    test("a dev build shows its name unlinked, without a build time", () => {
        const shown = footer({ sha: "dev", href: null, builtAgo: null, builtAt: null });
        expect(shown).toHaveTextContent(/^dev$/);
        expect(shown.querySelector("a")).toBeNull();
        expect(shown.querySelector("time")).toBeNull();
    });

    test("the footer links to the docs and the privacy policy", () => {
        const rendered = render(<Layout>page</Layout>);
        expect(rendered.getByRole("link", { name: "docs" })).toHaveAttribute("href", "/docs");
        expect(rendered.getByRole("link", { name: "privacy" })).toHaveAttribute("href", "/privacy");
    });

    test("Ctrl+A asks the navbar to focus adding a tack, and only while the page is shown", () => {
        const commands: unknown[] = [];
        const listener = (event: Event) =>
            event instanceof CustomEvent &&
            commands.push(COMMAND_DETAIL.parse(event.detail).command);
        document.addEventListener("tack_command", listener);
        const rendered = render(<Layout>page</Layout>);

        fireEvent.keyDown(window, { key: "a", ctrlKey: true });
        fireEvent.keyDown(rendered.getByRole("main"), { key: "a" });
        expect(commands).toEqual([Command.focus_nav_add]);

        rendered.unmount();
        fireEvent.keyDown(window, { key: "a", ctrlKey: true });
        expect(commands).toEqual([Command.focus_nav_add]);
        document.removeEventListener("tack_command", listener);
    });
});
