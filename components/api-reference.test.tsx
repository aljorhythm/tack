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
        expect(rename.getByText(/Needs a token/)).toBeVisible();
        expect(rename.getByText("from")).toBeVisible();
        expect(rename.getByText("how many tacks changed")).toBeVisible();
        expect(rename.getByText(/^curl -X PATCH/)).toBeVisible();
        expect(rename.getByText("400")).toBeVisible();
    });

    test("logging in needs no token, and has no optional field", () => {
        const login = within(renderAll().getByRole("region", { name: "Log in" }));
        expect(login.queryByText(/Needs a token/)).toBeNull();
        expect(login.queryByText(/optional/)).toBeNull();
    });
});
