import { fireEvent, render } from "@testing-library/react";
import useSessionUser from "../lib/client/useSessionUser";
import Navbar from "./navbar";
import type { UserType } from "../lib/accounts/account";

jest.mock("../lib/client/useSessionUser");
jest.mock(
    "./navbar-input",
    () =>
        function MockNavbarInput({ username }: { username: string }) {
            return <div>input for {username || "nobody"}</div>;
        },
);

const session = jest.mocked(useSessionUser);
const signedIn = (user: UserType | null) =>
    session.mockReturnValue([user, true, jest.fn(), null, jest.fn()]);

describe("Navbar", () => {
    beforeEach(() => jest.clearAllMocks());

    test("logged out: the docs, log in and sign up, no tack input", () => {
        session.mockReturnValue([null, false, jest.fn(), null, jest.fn()]);
        const rendered = render(<Navbar />);
        expect(rendered.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/login");
        expect(rendered.getByRole("link", { name: "Sign Up" })).toHaveAttribute("href", "/signup");
        expect(rendered.getByRole("link", { name: "Docs" })).toHaveAttribute("href", "/docs");
        expect(rendered.queryByText(/input for/)).toBeNull();
    });

    test("logged in: the input, and your name opening settings; no account buttons in the header", () => {
        signedIn({ id: "1", email: "demo@example.com", username: "demo" });
        const rendered = render(<Navbar />);
        expect(rendered.getByText("input for demo")).toBeVisible();
        expect(rendered.getByRole("link", { name: "demo" })).toHaveAttribute("href", "/settings");
        // log out and log in on another device are in settings; the docs too, and the footer
        expect(rendered.queryAllByRole("button")).toEqual([]);
        expect(rendered.queryByRole("link", { name: "Docs" })).toBeNull();
    });

    test("logged in before your account has loaded: no name yet", () => {
        signedIn(null);
        const rendered = render(<Navbar />);
        expect(rendered.getByText("input for nobody")).toBeVisible();
        // only the logo
        expect(rendered.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
            "/",
        ]);
    });
});
