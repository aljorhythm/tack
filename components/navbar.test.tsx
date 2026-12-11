import { fireEvent, render } from "@testing-library/react";
import useSessionUser from "../lib/client/useSessionUser";
import Navbar from "./navbar";

const mockPush = jest.fn();
jest.mock("next/router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("../lib/client/useSessionUser");
jest.mock(
    "./navbar-input",
    () =>
        function MockNavbarInput({ username }: { username: string }) {
            return <div>input for {username || "nobody"}</div>;
        },
);
jest.mock(
    "./login-link-button",
    () =>
        function MockLoginLinkButton() {
            return <button type="button">login link</button>;
        },
);

const session = useSessionUser as jest.MockedFunction<typeof useSessionUser>;
const logout = jest.fn();
const signedIn = (user: { username: string } | null) =>
    session.mockReturnValue([user as never, true, jest.fn(), null, logout]);

describe("Navbar", () => {
    beforeEach(() => jest.clearAllMocks());

    test("logged out: log in and sign up, no tack input", () => {
        session.mockReturnValue([null, false, jest.fn(), null, logout]);
        const rendered = render(<Navbar />);
        expect(rendered.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/login");
        expect(rendered.getByRole("link", { name: "Sign Up" })).toHaveAttribute("href", "/signup");
        expect(rendered.queryByText(/input for/)).toBeNull();
    });

    test("logged in: the input, your name going to your profile, and logout", () => {
        signedIn({ username: "demo" });
        const rendered = render(<Navbar />);
        expect(rendered.getByText("input for demo")).toBeVisible();

        fireEvent.click(rendered.getByRole("button", { name: "demo" }));
        expect(mockPush).toHaveBeenCalledWith({ pathname: "/profile/demo" });

        fireEvent.click(rendered.getByRole("button", { name: "Logout" }));
        expect(logout).toHaveBeenCalled();
    });

    test("logged in before your account has loaded: no name yet, logout still works", () => {
        signedIn(null);
        const rendered = render(<Navbar />);
        expect(rendered.getByText("input for nobody")).toBeVisible();
        expect(rendered.getAllByRole("button").map((b) => b.textContent)).toEqual([
            "login link",
            "Logout",
        ]);
    });
});
