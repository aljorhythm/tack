import * as z from "zod";
/**
 * @jest-environment node
 */
import { parseTagQuery } from "./tag-query";
import { tagQueryFilter } from "./tag-query-filter";

const filterOf = (query: string) => tagQueryFilter(parseTagQuery(query));

describe("tagQueryFilter()", () => {
    test("no query matches nothing, as an empty search always has", () => {
        expect(tagQueryFilter(null)).toEqual({ tags: { $all: [] } });
    });

    test("one tag", () => {
        expect(filterOf("a")).toEqual({ tags: "a" });
    });

    test("tags that must all be there are one $all, as before", () => {
        expect(filterOf("a b")).toEqual({ tags: { $all: ["a", "b"] } });
    });

    test("any of several tags is one $in", () => {
        expect(filterOf("a | b")).toEqual({ tags: { $in: ["a", "b"] } });
    });

    test("not is $nor", () => {
        expect(filterOf("-a")).toEqual({ $nor: [{ tags: "a" }] });
    });

    test("an and with groups keeps its plain tags in one $all", () => {
        expect(filterOf("(a | b) c d")).toEqual({
            $and: [{ tags: { $all: ["c", "d"] } }, { tags: { $in: ["a", "b"] } }],
        });
        expect(filterOf("a -b")).toEqual({
            $and: [{ tags: "a" }, { $nor: [{ tags: "b" }] }],
        });
    });

    test("an and of groups only has no $all", () => {
        expect(filterOf("(a | b) (c | d)")).toEqual({
            $and: [{ tags: { $in: ["a", "b"] } }, { tags: { $in: ["c", "d"] } }],
        });
    });

    test("an or with groups is $or", () => {
        expect(filterOf("a | b c")).toEqual({
            $or: [{ tags: "a" }, { tags: { $all: ["b", "c"] } }],
        });
    });

    test("untagged is a tack with no tags", () => {
        expect(filterOf("is:untagged")).toEqual({ tags: { $size: 0 } });
        expect(filterOf("-is:untagged")).toEqual({ $nor: [{ tags: { $size: 0 } }] });
    });

    test("a word is anywhere in the title, the url or a tag, taken literally", () => {
        const cpp = { $regex: "c\\+\\+", $options: "i" };
        expect(filterOf("word:c++")).toEqual({
            $or: [{ title: cpp }, { url: cpp }, { tags: cpp }],
        });
    });

    test("saved is a time, counted back from now, wherever it is in the query", () => {
        const now = new Date("2026-12-27T10:00:00Z");
        const at = (query: string) => tagQueryFilter(parseTagQuery(query), now);
        const lastWeek = { created_at: { $gte: new Date("2026-12-20T10:00:00Z") } };
        expect(at("saved:week")).toEqual(lastWeek);
        expect(at("a -saved:week")).toEqual({ $and: [{ tags: "a" }, { $nor: [lastWeek] }] });
        expect(at("a | saved:week")).toEqual({ $or: [{ tags: "a" }, lastWeek] });
        expect(at("saved:2026-11")).toEqual({
            created_at: {
                $gte: new Date("2026-11-01T00:00:00Z"),
                $lt: new Date("2026-12-01T00:00:00Z"),
            },
        });
        expect(at("saved:..2025")).toEqual({
            created_at: { $lt: new Date("2026-01-01T00:00:00Z") },
        });
    });

    describe("a site is the host in the url", () => {
        const from = (site: string, url: string) => {
            const { url: pattern } = z
                .object({ url: z.object({ $regex: z.string(), $options: z.string() }) })
                .parse(filterOf(`site:${site}`));
            return new RegExp(pattern.$regex, pattern.$options).test(url);
        };

        test.each([
            "https://martinfowler.com",
            "http://martinfowler.com/bliki/",
            "https://MartinFowler.com?a=b",
            "https://martinfowler.com#top",
            "https://www.martinfowler.com/",
            "https://old.blog.martinfowler.com/x",
            "https://martinfowler.com:8080/x",
            "https://me@martinfowler.com/x",
        ])("%s is from martinfowler.com", (url) => {
            expect(from("martinfowler.com", url)).toBe(true);
        });

        test.each([
            "https://notmartinfowler.com/",
            "https://martinfowler.com.example.org/",
            "https://martinfowlerxcom/",
            "https://example.org/martinfowler.com/",
            "https://example.org/?from=https://martinfowler.com/",
            "https://example.org/#.martinfowler.com/",
            "https://martinfowler.com@example.org/",
        ])("%s isn't", (url) => {
            expect(from("martinfowler.com", url)).toBe(false);
        });

        test("a subdomain finds only itself", () => {
            expect(from("docs.python.org", "https://docs.python.org/3/")).toBe(true);
            expect(from("docs.python.org", "https://python.org/")).toBe(false);
        });
    });
});
