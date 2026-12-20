import type { Queries, RenderResult } from "@testing-library/react";
import { act, fireEvent, render, waitFor } from "@testing-library/react";
import Profile from "../pages/profile/[username]";
import Layout from "./layout";
import api from "../lib/client/api";

// Next 13+ throws if useRouter() runs with no router mounted (Next 12 returned null).
jest.mock("next/router", () => ({
    useRouter() {
        return {
            route: "/",
            pathname: "",
            query: {},
            asPath: "",
            push: jest.fn(),
            reload: jest.fn(),
        };
    },
}));

describe("copy to clipboard", () => {
    test("should show toast", async () => {
        // the navbar asks who is signed in: nobody
        jest.spyOn(api, "getMe").mockResolvedValue(null);
        let rendered: RenderResult<Queries, HTMLElement, HTMLElement>;
        await act(() => {
            rendered = render(
                <Profile
                    key={null}
                    isOwner={false}
                    isSignedIn={false}
                    user={{
                        id: "",
                        email: "",
                        username: "",
                    }}
                    tacks={[]}
                    query={null}
                    tags={[]}
                    total={0}
                />,
                {
                    wrapper: Layout,
                },
            );
        });
        for (const _ in Array.from({ length: 3 })) {
            await act(async () => {
                fireEvent.click(rendered!.container.querySelector(".copy-to-clipboard")!);
            });
            expect(await rendered!.findByText("copied to clipboard")).toBeVisible();
            await waitFor(async () => {
                expect(rendered!.queryByText("copied to clipboard")).toBeNull();
            });
        }
    });
});

describe("downloading and importing all the tacks", () => {
    const profile = (isOwner: boolean) =>
        render(
            <Profile
                key={null}
                isOwner={isOwner}
                isSignedIn
                user={{ id: "1", email: "", username: "me" }}
                tacks={[]}
                query={null}
                tags={[]}
                total={0}
            />,
        );

    test("on your own profile", () => {
        const rendered = profile(true);
        expect(rendered.getByRole("link", { name: "download all my tacks" })).toHaveAttribute(
            "href",
            "/api/user/export",
        );
        expect(rendered.getByLabelText("import tacks from a downloaded file")).toBeInTheDocument();
    });

    test("not on someone else's", () => {
        const rendered = profile(false);
        expect(rendered.queryByRole("link", { name: "download all my tacks" })).toBeNull();
        expect(rendered.queryByLabelText("import tacks from a downloaded file")).toBeNull();
    });
});
