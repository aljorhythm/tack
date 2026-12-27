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
});
