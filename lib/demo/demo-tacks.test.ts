import { DEMO_USERNAME, demoTacks } from "./demo-tacks";

const now = new Date("2026-12-20T10:00:00.000Z");
const url = "https://example.com/a";
const start = () => {
    const demo = demoTacks(() => now);
    return { demo, api: demo.backend.api };
};

describe("demoTacks()", () => {
    test("starts with the demo user's tacks, newest first", () => {
        const { demo } = start();
        const times = demo.tacks().map((tack) => tack.created_at.getTime());
        expect(times.length).toBeGreaterThan(10);
        expect(times).toEqual([...times].sort((a, b) => b - a));
        expect(new Set(demo.tacks().map((tack) => tack.id)).size).toBe(times.length);
    });

    test("a tacked url comes first, with its tags as the server would store them", async () => {
        const { demo, api } = start();
        const { id, alreadySaved } = await api.addTack(`${url}?utm_source=x #Reading later`);
        expect(alreadySaved).toBeUndefined();
        expect(demo.tacks()[0]).toEqual({
            id,
            userId: DEMO_USERNAME,
            url,
            tags: ["reading", "later"],
            title: null,
            created_at: now,
        });
        expect(await api.getMyTack(id)).toBe(demo.tacks()[0]);
    });

    test("tacking a url again adds its new tags to the tack it has", async () => {
        const { demo, api } = start();
        const { id } = await api.addTack(`${url} a`);
        const count = demo.tacks().length;
        expect(await api.addTack(`${url} a b`)).toEqual({
            id,
            alreadySaved: { addedTags: ["b"] },
        });
        expect(demo.tacks()).toHaveLength(count);
        expect((await api.getMyTack(id)).tags).toEqual(["a", "b"]);
    });

    test("editing tags and deleting change only that tack, and tell whoever shows them", async () => {
        const { demo, api } = start();
        const [first, ...others] = demo.tacks();
        const onChange = jest.fn();
        const unsubscribe = demo.subscribe(onChange);

        expect(await api.editMyTack(first.id, "#One two")).toBe(true);
        expect(demo.tacks()).toEqual([{ ...first, tags: ["one", "two"] }, ...others]);
        expect(onChange).toHaveBeenCalledTimes(1);

        await api.deleteMyTack(first.id);
        expect(demo.tacks()).toEqual(others);
        expect(onChange).toHaveBeenCalledTimes(2);

        unsubscribe();
        await api.deleteMyTack(others[0].id);
        expect(onChange).toHaveBeenCalledTimes(2);
    });

    test("the tags to suggest are counted, most used first", async () => {
        const { api } = start();
        const counts = (await api.getMyTags()).map(({ count }) => count);
        expect(counts).toEqual([...counts].sort((a, b) => b - a));
    });

    test("one demo's changes don't reach another", async () => {
        const { demo, api } = start();
        const other = start().demo;
        await api.deleteMyTack(demo.tacks()[0].id);
        expect(other.tacks()).toHaveLength(demo.tacks().length + 1);
    });

    test("searches stay on /demo, and a page's text isn't read", async () => {
        const { demo, api } = start();
        expect(demo.backend.tacksHref(DEMO_USERNAME)).toEqual({ pathname: "/demo" });
        expect(demo.backend.tacksHref(DEMO_USERNAME, "a b")).toEqual({
            pathname: "/demo",
            query: { query: "a b" },
        });
        expect(await api.getTackText("demo-1")).toBeNull();
    });
});
