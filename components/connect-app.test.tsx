import { act, fireEvent, render, screen } from "@testing-library/react";
import api from "../lib/client/api";
import ConnectApp from "./connect-app";

const request = { client_id: "a", state: "s" };
const show = () =>
    render(
        <ConnectApp
            app="Claude"
            place="claude.ai"
            scopes={["tacks:read"]}
            username="alice"
            request={request}
        />,
    );

const press = (name: string) =>
    act(async () => void fireEvent.click(screen.getByRole("button", { name })));

afterEach(() => jest.restoreAllMocks());

test("says who asks, what for, as whom, and where you go back to", () => {
    show();
    expect(screen.getByRole("heading", { name: "Connect Claude to tagpin" })).toBeVisible();
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
        "Read pins and tags",
    ]);
    expect(screen.getByText("@alice")).toBeVisible();
    expect(screen.getByText("claude.ai")).toBeVisible();
});

test.each([
    ["Connect", true],
    ["Cancel", false],
])("%s goes back to the app with the answer", async (name, allow) => {
    // jsdom only follows a link within the page
    const answerApp = jest.spyOn(api, "answerApp").mockResolvedValue(`#${name}`);
    show();
    await press(name);
    expect(answerApp).toHaveBeenCalledWith(request, allow);
    expect(window.location.hash).toBe(`#${name}`);
});

test("a refusal says why, and stays", async () => {
    jest.spyOn(api, "answerApp").mockRejectedValue(new Error("at most 20"));
    show();
    await press("Connect");
    expect(screen.getByRole("alert")).toHaveTextContent("at most 20");
});
