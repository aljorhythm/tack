import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import * as z from "zod";
import { POPULAR_TAG, TACK_JSON } from "../lib/tacks/tack";
import type { CreateTackFrom, TackJson } from "../lib/tacks/tack";
import { CREATE_RESPONSE } from "../lib/app/types";
import type { CreateResponse } from "../lib/app/types";
import { jsonOf } from "../test-helpers/json";

const TACKS = z.array(TACK_JSON);
import randomCase from "random-case";

import type { TestTack } from "../test-helpers/tacks";
import {
    createTack,
    createTestTacks,
    importTackFrom,
    invalidUrl,
    daveFarley,
    django,
    java,
    jezHumble,
    nextjs,
    nodejs,
    react,
    springboot,
} from "../test-helpers/tacks";
import { signUp } from "../test-helpers/api-user";
import testSites from "../test-helpers/test-sites";
import { present } from "../test-helpers/present";

test.describe.serial("tacks api", () => {
    let token: string = "";

    test.beforeAll(async ({ request }) => {
        const userInfo = await signUp(request);
        token = userInfo.token;
    });

    async function addTackHelper(
        request: APIRequestContext,
        inputString: string,
        assertGotCreateResponseBody: (body: CreateResponse) => void,
        assertGotTacksResponseBody: (body: Array<TackJson>, id: string) => void,
        token: string,
    ) {
        const data: CreateTackFrom = {
            inputString,
        };
        const gotCreateResponse = await createTack(request, data, token);
        expect(gotCreateResponse.ok()).toBeTruthy();

        const gotCreateResponseBody = await jsonOf(gotCreateResponse, CREATE_RESPONSE);
        assertGotCreateResponseBody(gotCreateResponseBody);

        const gotGetResponse = await request.get(`/api/tack/tacks`, {
            headers: { token },
        });
        expect(gotGetResponse.ok()).toBeTruthy();
        const gotTacks = await jsonOf(gotGetResponse, TACKS);
        assertGotTacksResponseBody(gotTacks, gotCreateResponseBody.id);
    }

    test("should be able to add tack", async ({ request }) => {
        const url = invalidUrl();
        await addTackHelper(
            request,
            url,
            (gotCreateResponseBody) => {
                expect(gotCreateResponseBody).toMatchObject({
                    id: expect.any(String),
                });
            },
            (gotTacks, createdId) => {
                expect(gotTacks[0]).toMatchObject({
                    url,
                    id: createdId,
                    tags: [],
                });
            },
            token,
        );
    });

    test("should be able to add tack with tags", async ({ request }) => {
        const url = invalidUrl();
        const inputString = url + " #hello #there!";

        await addTackHelper(
            request,
            inputString,
            (gotCreateResponseBody) => {
                expect(gotCreateResponseBody).toMatchObject({
                    id: expect.any(String),
                });
            },
            (gotTacks, createdId) => {
                expect(gotTacks[0]).toMatchObject({
                    url,
                    id: createdId,
                    tags: ["hello", "there!"],
                });
            },
            token,
        );
    });

    test("a double space or a lone # saves no empty tag, adding or editing", async ({
        request,
    }) => {
        const url = invalidUrl();
        const created = await createTack(
            request,
            { inputString: `${url}  #hello # #there ` },
            token,
        );
        expect(created.ok()).toBeTruthy();
        const { id } = await jsonOf(created, CREATE_RESPONSE);

        const tagsOf = async () => {
            const response = await request.get(`/api/tack/tacks`, { headers: { token } });
            const tacks = await jsonOf(response, TACKS);
            return tacks.find((tack) => tack.id === id)?.tags;
        };
        expect(await tagsOf()).toEqual(["hello", "there"]);

        const edited = await request.patch(`/api/user/tack/${id}`, {
            headers: { token },
            data: { tagsString: "#hello  # #again " },
        });
        expect(edited.ok()).toBeTruthy();
        expect(await tagsOf()).toEqual(["hello", "again"]);
    });

    test("adding a url you already have adds its new tags to that tack instead of a duplicate", async ({
        request,
    }) => {
        const url = invalidUrl();
        const first = await jsonOf(
            await createTack(request, { inputString: `${url} #old #both` }, token),
            CREATE_RESPONSE,
        );

        const again = await createTack(request, { inputString: `${url} #both #new` }, token);
        expect(again.ok()).toBeTruthy();
        expect(await again.json()).toEqual({
            id: first.id,
            alreadySaved: { addedTags: ["new"] },
        });

        const tacks = await jsonOf(
            await request.get(`/api/tack/tacks`, { headers: { token } }),
            TACKS,
        );
        const withUrl = tacks.filter((tack) => tack.url === url);
        expect(withUrl).toHaveLength(1);
        expect(present(withUrl[0]).tags).toEqual(["old", "both", "new"]);
    });

    test("another user's tack with the same url doesn't count as already saved", async ({
        request,
    }) => {
        const url = invalidUrl();
        await createTack(request, { inputString: `${url} #mine` }, token);
        const other = await signUp(request);

        const response = await jsonOf(
            await createTack(request, { inputString: `${url} #theirs` }, other.token),
            CREATE_RESPONSE,
        );
        expect(response.alreadySaved).toBeUndefined();
    });

    test("a tack's text is its owner's: another user is answered as if there were no such tack", async ({
        request,
    }) => {
        const site = testSites[0];
        const { id } = await jsonOf(
            await createTack(request, { inputString: `${site.url} #mine` }, token),
            CREATE_RESPONSE,
        );
        const other = await signUp(request);

        const text = (userToken: string) =>
            request.get(`/api/tack/${id}/text`, { headers: { token: userToken } });
        expect(await (await text(token)).json()).toEqual({ text: site.text });
        expect(await (await text(other.token)).json()).toEqual({ text: null });
    });

    test("a page on the server's own network isn't fetched: the tack has no title and no text", async ({
        request,
    }) => {
        // the app's own test page, by another name: 127.0.0.1 is this machine, not tack's own origin
        const internal = new URL(testSites[0].url);
        internal.hostname = "127.0.0.1";
        const { id } = await jsonOf(
            await createTack(request, { inputString: `${internal.href} #internal` }, token),
            CREATE_RESPONSE,
        );

        const tack = await jsonOf(
            await request.get(`/api/user/tack/${id}`, { headers: { token } }),
            TACK_JSON,
        );
        expect(tack.title).not.toEqual(testSites[0].title);
        const text = await request.get(`/api/tack/${id}/text`, { headers: { token } });
        expect(await text.json()).toEqual({ text: null });
    });

    test("a tack is saved without tracking parameters", async ({ request }) => {
        const url = invalidUrl();

        await addTackHelper(
            request,
            `${url}?utm_source=newsletter&id=7&fbclid=abc #hello`,
            () => {},
            (gotTacks, createdId) => {
                expect(gotTacks[0]).toMatchObject({ url: `${url}?id=7`, id: createdId });
            },
            token,
        );
    });

    const testCases: Array<{ searchInput: string; expected: Array<TestTack> }> = [
        { searchInput: "doesnotexist", expected: [] },
        { searchInput: "programming", expected: [java, springboot, django] },
        { searchInput: "javascript typescript", expected: [nodejs, nextjs, react] },
        { searchInput: "javascript #typescript", expected: [nodejs, nextjs, react] },
        { searchInput: "devops agile continuous-delivery", expected: [daveFarley, jezHumble] },
        { searchInput: "devops agile #continuous-delivery", expected: [daveFarley, jezHumble] },
    ];

    test("create test tacks", async ({ request }) => {
        await createTestTacks(request, token);
        const gotGetResponse = await request.get(`/api/tack/tacks`, {
            headers: { token },
        });
        const tacks = await jsonOf(gotGetResponse, TACKS);
        expect(
            tacks.some((t) => {
                return t.url === java.url;
            }),
        ).toBe(true);
    });

    for (const testCase of testCases) {
        test(`should be able to search tack with tags ${testCase.searchInput}`, async ({
            request,
        }) => {
            const { searchInput: query, expected } = testCase;
            const gotQueryResponse = await request.get(`/api/tack/tacks`, {
                params: { query },
                headers: { token: token },
            });
            const gotTacks = await jsonOf(gotQueryResponse, TACKS);
            expect(
                gotTacks.map((tack) => {
                    return { url: tack.url, tags: tack.tags };
                }),
            ).toEqual(expect.arrayContaining(expected));
            expect(gotTacks.length).toEqual(expected.length);
        });
    }

    test("my tags with counts, for the search box's suggestions", async ({ request }) => {
        const tag = `suggest${Date.now()}`;
        await createTack(request, { inputString: `${invalidUrl()} #${tag}` }, token);
        await createTack(request, { inputString: `${invalidUrl()} #${tag}` }, token);
        const response = await request.get(`/api/user/tags`, { headers: { token } });
        expect(response.ok()).toBeTruthy();
        const tags = await jsonOf(response, z.array(POPULAR_TAG));
        expect(tags).toContainEqual({ tag, count: 2 });
    });

    test("search ignores extra spaces: a trailing space finds the same tacks", async ({
        request,
    }) => {
        const tag = `spaces${Date.now()}`;
        await createTack(request, { inputString: `${invalidUrl()} #${tag}` }, token);
        const search = async (query: string) =>
            jsonOf(
                await request.get(`/api/tack/tacks?query=${encodeURIComponent(query)}`, {
                    headers: { token },
                }),
                TACKS,
            );
        expect(await search(tag)).toHaveLength(1);
        expect(await search(`${tag} `)).toHaveLength(1);
        expect(await search(`  ${tag}   `)).toHaveLength(1);
    });

    test("search combines tags with or (|), not (-), groups and quotes", async ({ request }) => {
        // tags unique to this run, so the user's other tacks don't match
        const p = `q${Date.now()}`;
        const [a, b, c, later] = [`${p}a`, `${p}b`, `${p}c`, `${p}later`];
        const odd = `${p}x|y`;
        const tacks = {
            one: [a, c],
            two: [b, c],
            three: [a],
            four: [a, b, later],
            five: [odd],
        };
        const urls: Record<string, string> = {};
        for (const [name, tags] of Object.entries(tacks)) {
            urls[name] = invalidUrl();
            const created = await createTack(
                request,
                { inputString: `${urls[name]} ${tags.map((tag) => `#${tag}`).join(" ")}` },
                token,
            );
            expect(created.ok()).toBeTruthy();
        }

        const found = async (query: string) => {
            const response = await request.get(`/api/tack/tacks`, {
                params: { query },
                headers: { token },
            });
            expect(response.ok()).toBeTruthy();
            const got = await jsonOf(response, TACKS);
            return Object.keys(urls)
                .filter((name) => got.some((tack) => tack.url === urls[name]))
                .sort();
        };

        expect(await found(`(${a} | ${b}) ${c}`)).toEqual(["one", "two"]);
        expect(await found(`${a} -${b}`)).toEqual(["one", "three"]);
        expect(await found(`${a} | ${b}`)).toEqual(["four", "one", "three", "two"]);
        expect(await found(`"${odd}"`)).toEqual(["five"]);
        expect(await found(`${a} ${b}`)).toEqual(["four"]);
        expect(await found(`${a} & -${later} -${c}`)).toEqual(["three"]);
        // only without: everything except those tags (only "not" tags in the search box)
        expect(await found(`-${later}`)).toEqual(["five", "one", "three", "two"]);
        expect(await found(`-${later} -${c}`)).toEqual(["five", "three"]);
        expect(await found(`| ( -`)).toEqual([]);
    });

    test("search finds words anywhere in a title, a url or a tag, in any case", async ({
        request,
    }) => {
        const own = await signUp(request);
        const [one, two] = testSites;
        await createTack(request, { inputString: `${one.url} #later` }, own.token);
        await createTack(request, { inputString: `${two.url} #practical` }, own.token);
        const found = async (query: string) => {
            const response = await request.get(`/api/tack/tacks`, {
                params: { query },
                headers: { token: own.token },
            });
            return (await jsonOf(response, TACKS)).map((tack) => tack.title).sort();
        };
        expect(await found("word:ONE.htm")).toEqual(["One"]);
        expect(await found("word:wo.htm")).toEqual(["Two"]);
        expect(await found("word:pract")).toEqual(["Two"]);
        expect(await found("word:test-sites")).toEqual(["One", "Two"]);
        expect(await found("word:test-sites -later")).toEqual(["Two"]);
        expect(await found("later | word:wo.htm")).toEqual(["One", "Two"]);
        // literally: a dot is a dot, and nothing else is a pattern
        expect(await found("word:one.")).toEqual(["One"]);
        expect(await found("word:o.e")).toEqual([]);
        expect(await found('word:"("')).toEqual([]);
    });

    test("search finds the tacks with no tags, or only those with some", async ({ request }) => {
        const own = await signUp(request);
        const [one, two] = testSites;
        await createTack(request, { inputString: one.url }, own.token);
        await createTack(request, { inputString: `${two.url} #later` }, own.token);
        const found = async (query: string) => {
            const response = await request.get(`/api/tack/tacks`, {
                params: { query },
                headers: { token: own.token },
            });
            return (await jsonOf(response, TACKS)).map((tack) => tack.title).sort();
        };
        expect(await found("is:untagged")).toEqual(["One"]);
        expect(await found("-is:untagged")).toEqual(["Two"]);
        expect(await found("later | is:untagged")).toEqual(["One", "Two"]);
        expect(await found("is:untagged word:two.htm")).toEqual([]);
    });

    test("search finds the tacks saved lately, or on a date", async ({ request }) => {
        const own = await signUp(request);
        const DAY = 24 * 60 * 60 * 1000;
        const save = async (savedAt: Date) => {
            const url = invalidUrl();
            await importTackFrom(request, { url, tags: ["reading"], savedAt }, own.token);
            return url;
        };
        const now = Date.now();
        const recent = await save(new Date(now - 6 * DAY));
        const thisMonth = await save(new Date(now - 20 * DAY));
        const lastOfMay = await save(new Date("2020-05-31T23:59:59.999Z"));
        const firstOfJune = await save(new Date("2020-06-01T00:00:00.000Z"));
        const found = async (query: string) => {
            const response = await request.get(`/api/tack/tacks`, {
                params: { query },
                headers: { token: own.token },
            });
            return (await jsonOf(response, TACKS)).map((tack) => tack.url);
        };
        // newest first, as always
        expect(await found("saved:week")).toEqual([recent]);
        expect(await found("saved:month")).toEqual([recent, thisMonth]);
        expect(await found("reading -saved:month")).toEqual([firstOfJune, lastOfMay]);
        expect(await found("saved:2020-05")).toEqual([lastOfMay]);
        expect(await found("saved:2020-06-01")).toEqual([firstOfJune]);
        expect(await found("saved:2020-05..2020-06")).toEqual([firstOfJune, lastOfMay]);
        expect(await found("saved:2020-05-32")).toEqual([]);
    });

    test("search finds the tacks from a site and its subdomains", async ({ request }) => {
        const own = await signUp(request);
        const [site, other] = [new URL(invalidUrl()).host, new URL(invalidUrl()).host];
        const saved = [
            `https://${site}/a`,
            `https://blog.${site}/b`,
            `https://${other}/${site}/c`,
            `https://not${site}/d`,
        ];
        for (const url of saved) {
            await createTack(request, { inputString: `${url} #reading` }, own.token);
        }
        const found = async (query: string) => {
            const response = await request.get(`/api/tack/tacks`, {
                params: { query },
                headers: { token: own.token },
            });
            return (await jsonOf(response, TACKS)).map((tack) => tack.url).sort();
        };
        const [a, b, c, d] = saved;
        expect(await found(`site:${site}`)).toEqual([a, b].sort());
        expect(await found(`site:https://www.${site}/any`)).toEqual([a, b].sort());
        expect(await found(`reading -site:${site}`)).toEqual([c, d].sort());
        expect(await found(`site:blog.${site} | site:${other}`)).toEqual([b, c].sort());
    });

    test("should be able to add and search tack with case insensitive tags", async ({
        request,
    }) => {
        const singapore = { url: "singapore", tags: ["country", "southeast-asia"] };
        const malaysia = { url: "malaysia", tags: ["country", "southeast-asia"] };
        const unitedkingdom = { url: "unitedkingdom", tags: ["country", "europe"] };
        const kualalumpur = { url: "kualalumpur", tags: ["city", "southeast-asia"] };
        const gordonramsey = { url: "gordonramsey", tags: ["food", "chef"] };
        const testTacks = [singapore, malaysia, unitedkingdom, kualalumpur, gordonramsey];
        await Promise.all(
            testTacks.map(async (testTack) => {
                await createTack(
                    request,
                    {
                        inputString: `${testTack.url} ${testTack.tags.map(randomCase).join(" ")}`,
                    },
                    token,
                );
            }),
        );

        const testCases: Array<{ searchInput: string; expected: Array<TestTack> }> = [
            { searchInput: "doesnotexist", expected: [] },
            { searchInput: "food", expected: [gordonramsey] },
            { searchInput: "country", expected: [singapore, malaysia, unitedkingdom] },
            { searchInput: "southeast-asia", expected: [singapore, malaysia, kualalumpur] },
        ];

        await Promise.all(
            testCases.map(async (testCase) => {
                const { searchInput: query, expected } = testCase;
                const gotQueryResponse = await request.get(`/api/tack/tacks`, {
                    params: { query: randomCase(query) },
                    headers: { token: token },
                });
                const gotTacks = await jsonOf(gotQueryResponse, TACKS);
                expect(
                    gotTacks.map((gotTack) => {
                        return { url: gotTack.url, tags: gotTack.tags };
                    }),
                ).toEqual(expect.arrayContaining(expected));
                expect(gotTacks.length).toEqual(expected.length);
            }),
        );
    });
});
