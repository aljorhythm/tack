import type { Filter } from "mongodb";
import type { DbTack } from "./tack-repository";
import type { TagQuery } from "./tag-query";

type TagFilter = Filter<DbTack>;

function tagsOf(parts: TagQuery[]): string[] {
    return parts.flatMap((part) => (part.kind === "tag" ? [part.tag] : []));
}

// The MongoDB filter for the tacks a tag query finds. No query (empty, or only operators) finds
// nothing, as an empty search always has.
export function tagQueryFilter(query: TagQuery | null): TagFilter {
    if (query === null) {
        return { tags: { $all: [] } };
    }
    switch (query.kind) {
        case "tag":
            return { tags: query.tag };
        case "untagged":
            return { tags: { $size: 0 } };
        case "word": {
            // taken literally: its characters mean nothing to the pattern
            const $regex = query.word.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
            const anywhere = { $regex, $options: "i" };
            return { $or: [{ title: anywhere }, { url: anywhere }, { tags: anywhere }] };
        }
        case "not":
            return { $nor: [tagQueryFilter(query.of)] };
        case "and": {
            // the plain tags in one $all, as a search for several tags always was
            const tags = tagsOf(query.of);
            const others = query.of.filter((part) => part.kind !== "tag").map(tagQueryFilter);
            const allTags: TagFilter[] =
                tags.length === 0
                    ? []
                    : [tags.length === 1 ? { tags: tags[0] } : { tags: { $all: tags } }];
            return others.length === 0 ? allTags[0] : { $and: [...allTags, ...others] };
        }
        case "or": {
            const tags = tagsOf(query.of);
            return tags.length === query.of.length
                ? { tags: { $in: tags } }
                : { $or: query.of.map(tagQueryFilter) };
        }
    }
}
