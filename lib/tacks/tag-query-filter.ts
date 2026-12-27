import type { Filter } from "mongodb";
import type { DbTack } from "./tack-repository";
import { savedRange } from "./saved-when";
import type { TagQuery } from "./tag-query";

type TagFilter = Filter<DbTack>;

function tagsOf(parts: TagQuery[]): string[] {
    return parts.flatMap((part) => (part.kind === "tag" ? [part.tag] : []));
}

// Text to find as it is: its characters mean nothing to the pattern.
function literally(text: string): string {
    return text.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
}

// The MongoDB filter for the tacks a tag query finds. No query (empty, or only operators) finds
// nothing, as an empty search always has. The last 7 days are counted back from `now`.
export function tagQueryFilter(query: TagQuery | null, now = new Date()): TagFilter {
    const filterOf = (part: TagQuery) => tagQueryFilter(part, now);
    if (query === null) {
        return { tags: { $all: [] } };
    }
    switch (query.kind) {
        case "tag":
            return { tags: query.tag };
        case "untagged":
            return { tags: { $size: 0 } };
        case "word": {
            const anywhere = { $regex: literally(query.word), $options: "i" };
            return { $or: [{ title: anywhere }, { url: anywhere }, { tags: anywhere }] };
        }
        case "site": {
            // the url's host: this one, or one that ends in a dot and this one (a subdomain)
            const before = "^[a-z][a-z0-9+.-]*://([^/?#]*[.@])?";
            const after = "\\.?(:[0-9]*)?([/?#]|$)";
            return { url: { $regex: before + literally(query.host) + after, $options: "i" } };
        }
        case "saved": {
            const { from, to } = savedRange(query.when, now);
            return { created_at: { ...(from && { $gte: from }), ...(to && { $lt: to }) } };
        }
        case "not":
            return { $nor: [filterOf(query.of)] };
        case "and": {
            // the plain tags in one $all, as a search for several tags always was
            const tags = tagsOf(query.of);
            const others = query.of.filter((part) => part.kind !== "tag").map(filterOf);
            const allTags: TagFilter = { tags: { $all: tags } };
            if (others.length === 0) {
                return allTags;
            }
            const plain = tags.length > 1 ? [allTags] : tags.map((tag) => ({ tags: tag }));
            return { $and: [...plain, ...others] };
        }
        case "or": {
            const tags = tagsOf(query.of);
            return tags.length === query.of.length
                ? { tags: { $in: tags } }
                : { $or: query.of.map(filterOf) };
        }
    }
}
