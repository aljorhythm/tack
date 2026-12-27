import { act, fireEvent, render, within } from "@testing-library/react";
import api from "../lib/client/api";
import type { ApiKey } from "../lib/identity/api-key";
import { elementOf } from "../test-helpers/testing-library";
import ApiKeys from "./api-keys";
import { present } from "../test-helpers/present";

const script: ApiKey = {
    id: "k1",
    name: "my script",
    scopes: ["tacks:read", "tacks:write"],
    start: "tack_AbCd",
    createdAt: "2026-12-20T10:00:00.000Z",
    lastUsedAt: "2026-12-22T08:00:00.000Z",
    app: false,
};
const agent: ApiKey = {
    ...script,
    id: "k2",
    name: "an agent",
    scopes: ["tacks:read"],
    start: "tack_EfGh",
    lastUsedAt: null,
};

describe("ApiKeys", () => {
    afterEach(() => jest.restoreAllMocks());

    test("lists each key with its scopes and when it was last used, never the key", () => {
        const rendered = render(<ApiKeys keys={[script, agent]} />);
        const [first, second] = rendered.getAllByRole("listitem");
        expect(first).toHaveTextContent("my script");
        expect(first).toHaveTextContent("tack_AbCd…");
        expect(first).toHaveTextContent("tacks:read tacks:write");
        expect(first).toHaveTextContent("made 2026-12-20, last used 2026-12-22");
        expect(second).toHaveTextContent("made 2026-12-20, never used");
    });

    test("a connected app is listed as one, and disconnected", async () => {
        const app = { ...agent, name: "Claude", start: "tacka_XyZ", app: true };
        const revoke = jest.spyOn(api, "revokeApiKey").mockResolvedValue();
        const confirm = jest.spyOn(window, "confirm").mockReturnValue(true);
        const rendered = render(<ApiKeys keys={[app]} />);
        expect(rendered.getByRole("listitem")).toHaveTextContent("Claude connected app");
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Disconnect Claude" }));
        });
        expect(confirm).toHaveBeenCalledWith("Disconnect Claude? It stops working at once.");
        expect(revoke).toHaveBeenCalledWith(app.id);
        expect(rendered.queryByRole("listitem")).toBeNull();
    });

    test("with no keys, says so", () => {
        const rendered = render(<ApiKeys keys={[]} />);
        expect(rendered.getByText(/no keys yet/i)).toBeVisible();
    });

    test("makes a key with a name and the scopes ticked, shows it once, and lists it", async () => {
        const made = { ...agent, id: "k3", name: "reader", key: "tack_secret" };
        jest.spyOn(api, "createApiKey").mockResolvedValue(made);
        const rendered = render(<ApiKeys keys={[]} />);
        // reading tacks is ticked to begin with
        expect(rendered.getByRole("checkbox", { name: /tacks:read/ })).toBeChecked();
        expect(rendered.getByRole("checkbox", { name: /tacks:delete/ })).not.toBeChecked();

        fireEvent.change(rendered.getByRole("textbox", { name: "Key name" }), {
            target: { value: "reader" },
        });
        fireEvent.click(rendered.getByRole("checkbox", { name: /keys:read/ }));
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Make a key" }));
        });

        expect(api.createApiKey).toHaveBeenCalledWith("reader", ["tacks:read", "keys:read"]);
        expect(rendered.getByRole("textbox", { name: "New API key" })).toHaveValue("tack_secret");
        expect(rendered.getByText(/won't be shown again/)).toBeVisible();
        expect(rendered.getByRole("listitem")).toHaveTextContent("reader");
        expect(rendered.getByRole("listitem")).not.toHaveTextContent("tack_secret");
        expect(rendered.getByRole("textbox", { name: "Key name" })).toHaveValue("");
    });

    test("copy puts the new key on the clipboard, clicking it selects it; done hides it for good", async () => {
        jest.spyOn(api, "createApiKey").mockResolvedValue({ ...agent, key: "tack_secret" });
        const writeText = jest.fn().mockResolvedValue(undefined);
        Object.assign(navigator, { clipboard: { writeText } });
        const rendered = render(<ApiKeys keys={[]} />);
        fireEvent.change(rendered.getByRole("textbox", { name: "Key name" }), {
            target: { value: "x" },
        });
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Make a key" }));
        });

        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Copy key" }));
        });
        expect(writeText).toHaveBeenCalledWith("tack_secret");
        expect(rendered.getByRole("button", { name: "Copied" })).toBeVisible();

        // clicking the key selects it, for copying by hand
        const shown = elementOf(
            HTMLInputElement,
            rendered.getByRole("textbox", { name: "New API key" }),
        );
        fireEvent.focus(shown);
        expect([shown.selectionStart, shown.selectionEnd]).toEqual([0, "tack_secret".length]);

        fireEvent.click(rendered.getByRole("button", { name: "Done" }));
        expect(rendered.queryByRole("textbox", { name: "New API key" })).toBeNull();
    });

    test("a key needs a name and a scope before it can be made", () => {
        const rendered = render(<ApiKeys keys={[]} />);
        const make = rendered.getByRole("button", { name: "Make a key" });
        expect(make).toBeDisabled();
        fireEvent.change(rendered.getByRole("textbox", { name: "Key name" }), {
            target: { value: "x" },
        });
        expect(make).toBeEnabled();
        fireEvent.click(rendered.getByRole("checkbox", { name: /tacks:read/ }));
        expect(make).toBeDisabled();
    });

    test("a refused key says why", async () => {
        jest.spyOn(api, "createApiKey").mockRejectedValue(
            new Error("at most 20 keys: revoke one first"),
        );
        const rendered = render(<ApiKeys keys={[]} />);
        fireEvent.change(rendered.getByRole("textbox", { name: "Key name" }), {
            target: { value: "x" },
        });
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Make a key" }));
        });
        expect(rendered.getByRole("alert")).toHaveTextContent("at most 20 keys: revoke one first");
        expect(rendered.queryByRole("textbox", { name: "New API key" })).toBeNull();
    });

    test("revoking asks first, then the key is gone from the list", async () => {
        jest.spyOn(api, "revokeApiKey").mockResolvedValue();
        const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
        const rendered = render(<ApiKeys keys={[script, agent]} />);
        const revoke = within(present(rendered.getAllByRole("listitem")[0])).getByRole("button", {
            name: "Revoke my script",
        });

        await act(async () => {
            fireEvent.click(revoke);
        });
        expect(confirm).toHaveBeenCalledWith(
            "Revoke my script? Anything using it stops working at once.",
        );
        expect(api.revokeApiKey).not.toHaveBeenCalled();

        confirm.mockReturnValue(true);
        await act(async () => {
            fireEvent.click(revoke);
        });
        expect(api.revokeApiKey).toHaveBeenCalledWith("k1");
        expect(rendered.getAllByRole("listitem")).toHaveLength(1);
        expect(rendered.getByRole("listitem")).toHaveTextContent("an agent");
    });

    test("a key that couldn't be revoked stays, and says why", async () => {
        jest.spyOn(api, "revokeApiKey").mockRejectedValue(new Error("no such key"));
        jest.spyOn(window, "confirm").mockReturnValue(true);
        const rendered = render(<ApiKeys keys={[script]} />);
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Revoke my script" }));
        });
        expect(rendered.getByRole("alert")).toHaveTextContent("no such key");
        expect(rendered.getByRole("listitem")).toHaveTextContent("my script");
    });
});
