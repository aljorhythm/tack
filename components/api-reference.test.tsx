import { render, within } from "@testing-library/react";
import { ENDPOINTS } from "../lib/docs/api";
import { endpointDoc } from "../lib/docs/reference";
import ApiReference from "./api-reference";

describe("ApiReference", () => {
    const renderAll = () => render(<ApiReference endpoints={ENDPOINTS.map(endpointDoc)} />);

    test("every endpoint, each with an address to link to", () => {
        const { container } = renderAll();
        const shown = [...container.querySelectorAll(".endpoint")];
        expect(shown.map(({ id }) => id)).toEqual(ENDPOINTS.map((e) => endpointDoc(e).id));
    });

    test("what one takes and answers, how to call it, and when it's refused", () => {
        const rename = within(
            renderAll().getByRole("region", { name: "Rename a tag on all your tacks" }),
        );
        expect(rename.getByText("/api/user/tags")).toBeVisible();
        expect(rename.getByText(/Scope: tacks:write; a key without it gets 403/)).toBeVisible();
        expect(rename.getByText("from")).toBeVisible();
        expect(rename.getByText("how many tacks changed")).toBeVisible();
        expect(rename.getByText(/^curl -X PATCH/)).toBeVisible();
        expect(rename.getByText("400")).toBeVisible();
    });

    test("the exchange takes an API key, and revoking a key answers nothing", () => {
        const rendered = renderAll();
        const exchange = within(
            rendered.getByRole("region", { name: "Exchange an API key for a 15-minute token" }),
        );
        expect(exchange.getByText(/Send an API key itself/)).toBeVisible();
        const revoke = within(rendered.getByRole("region", { name: "Revoke an API key" }));
        expect(revoke.getByText(/Answers 204, with nothing/)).toBeVisible();
    });

    test("logging in needs no token, and has no optional field", () => {
        const login = within(renderAll().getByRole("region", { name: "Log in" }));
        expect(login.queryByText(/Scope:/)).toBeNull();
        expect(login.queryByText(/optional/)).toBeNull();
    });
});
