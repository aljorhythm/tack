import { test, expect } from "@playwright/test";
import type { APIRequestContext } from "@playwright/test";
import * as z from "zod";
import { TACK_JSON } from "../lib/tacks/tack";
import { jsonOf } from "../test-helpers/json";
import { createTack, invalidUrl } from "../test-helpers/tacks";
import { signUp } from "../test-helpers/api-user";

const myTags = async (request: APIRequestContext, token: string) => {
    const tacks = await jsonOf(
        await request.get(`/api/tack/tacks`, { headers: { token } }),
        z.array(TACK_JSON),
    );
    return Object.fromEntries(tacks.map((tack) => [tack.url, tack.tags]));
};

test.describe("rename my tags", () => {
    test("renames a tag on all my tacks, merging where the new name is already there", async ({
        request,
    }) => {
        const me = await signUp(request);
        const [a, b, c] = [invalidUrl(), invalidUrl(), invalidUrl()];
        await createTack(request, { inputString: `${a} #gitflow #git` }, me.token);
        await createTack(request, { inputString: `${b} #git-flow #gitflow` }, me.token);
        await createTack(request, { inputString: `${c} #other` }, me.token);
        const someoneElse = await signUp(request);
        const theirs = invalidUrl();
        await createTack(request, { inputString: `${theirs} #gitflow` }, someoneElse.token);

        const response = await request.patch(`/api/user/tags`, {
            data: { from: "gitflow", to: "#Git-Flow" },
            headers: { token: me.token },
        });
        expect(response.status()).toBe(200);
        expect(await response.json()).toEqual({ to: "git-flow", tacks: 2 });

        expect(await myTags(request, me.token)).toEqual({
            [a]: ["git-flow", "git"],
            [b]: ["git-flow"],
            [c]: ["other"],
        });
        expect(await myTags(request, someoneElse.token)).toEqual({ [theirs]: ["gitflow"] });
    });

    test("a new name that isn't a tag, or the same name, is refused", async ({ request }) => {
        const me = await signUp(request);
        await createTack(request, { inputString: `${invalidUrl()} #gitflow` }, me.token);
        for (const data of [
            { from: "gitflow", to: "git flow" },
            { from: "gitflow", to: "#" },
            { from: "gitflow", to: "gitflow" },
            { from: "", to: "x" },
            { to: "x" },
        ]) {
            const response = await request.patch(`/api/user/tags`, {
                data,
                headers: { token: me.token },
            });
            expect(response.status(), JSON.stringify(data)).toBe(400);
        }
        expect(Object.values(await myTags(request, me.token))).toEqual([["gitflow"]]);
    });

    test("needs a login", async ({ request }) => {
        const response = await request.patch(`/api/user/tags`, {
            data: { from: "a", to: "b" },
        });
        expect(response.status()).toBe(401);
    });
});
