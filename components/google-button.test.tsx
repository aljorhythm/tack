import { render, screen, fireEvent } from "@testing-library/react";
import GoogleButton from "./google-button";
import api from "../lib/client/api";

jest.mock("../lib/client/api", () => ({
    __esModule: true,
    default: { googleSignInUrl: jest.fn() },
}));

const mockRouter: { query: Record<string, string> } = { query: {} };
jest.mock("next/router", () => ({ useRouter: () => mockRouter }));

const signInUrl = jest.mocked(api.googleSignInUrl);

test("goes to the url tack gives, keeping where it leads, or says it failed", async () => {
    mockRouter.query = { next: "/oauth/authorize?a=b" };
    render(<GoogleButton />);
    const button = screen.getByRole("button", { name: "Sign in with Google" });

    signInUrl.mockRejectedValueOnce(new Error("down"));
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("Try again");

    // jsdom only follows a link within the page
    signInUrl.mockResolvedValueOnce("#google");
    fireEvent.click(button);
    await screen.findByText("or");
    await new Promise((done) => setTimeout(done));
    expect(window.location.hash).toBe("#google");
    expect(signInUrl).toHaveBeenLastCalledWith("/oauth/authorize?a=b");
    expect(screen.queryByRole("alert")).toBeNull();
});

test("alone on the page (sign-up on prod), it doesn't say 'or'", () => {
    render(<GoogleButton alone />);
    expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeVisible();
    expect(screen.queryByText("or")).toBeNull();
});
