import Link from "next/link";
import classNames from "classnames";
import { useEffect, useRef, useState } from "react";
import type { PopularTag } from "../lib/tacks/tack";
import type { TagQuery } from "../lib/tacks/tag-query";
import { isMarkedTerm, parseTagQuery } from "../lib/tacks/tag-query";
import { allTags, removeTag, searchFromQuery, searchQuery } from "../lib/tacks/tag-boxes";
import { matchTags } from "../lib/tacks/tags";

// How many tags are listed at first: the most used ones, about a screen's height. Most tags are used
// once, and a list of hundreds hides the ones used often.
export const TOP_TAGS = 20;

export type SidebarTag = PopularTag & {
    // in the search (in a box)
    active: boolean;
    // in the search as without
    excluded: boolean;
    // the query a click leads to: just this tag, or, for a tag in the search, the search without it
    query: string | null;
};

// The tags a query asks for (not the ones it excludes), however it's written.
function wantedTags(query: TagQuery, negated = false): string[] {
    switch (query.kind) {
        case "tag":
            return negated ? [] : [query.tag];
        case "word":
        case "site":
        case "saved":
        case "untagged":
            return [];
        case "not":
            return wantedTags(query.of, !negated);
        case "and":
        case "or":
            return query.of.flatMap((part) => wantedTags(part, negated));
    }
}

// Whether a query asks for anything (an empty one is the whole profile).
export function hasSearch(query: string | null): boolean {
    return parseTagQuery(query ?? "") !== null;
}

// A profile's tags, most used first then by name, marked when they are in the search. Tags in the
// search that aren't counted (no tack found has them) are added with 0, so a click can still take
// them out of the search.
export function sidebarTags(counted: PopularTag[], query: string | null): SidebarTag[] {
    const search = searchFromQuery(query);
    // a query the boxes can't hold (typed in the url): mark its tags, and a click searches one
    const parsed = parseTagQuery(query ?? "");
    const wanted = search === null && parsed !== null ? wantedTags(parsed) : [];
    const inQuery = new Set(
        search === null ? wanted : allTags(search).filter((term) => !isMarkedTerm(term)),
    );
    const missing = [...inQuery].filter((tag) => !counted.some((t) => t.tag === tag));
    return [...counted, ...missing.map((tag) => ({ tag, count: 0 }))]
        .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
        .map(({ tag, count }) => {
            if (search === null) {
                return { tag, count, active: wanted.includes(tag), excluded: false, query: tag };
            }
            const excluded = search.without.includes(tag);
            const inSearch = allTags(search).includes(tag);
            return {
                tag,
                count,
                active: inSearch && !excluded,
                excluded,
                query: inSearch ? searchQuery(removeTag(search, tag)) || null : tag,
            };
        });
}

function rowClass(active: boolean, excluded = false) {
    const base =
        "flex h-9 items-center justify-between gap-3 whitespace-nowrap rounded-sm border px-3 text-sm md:h-8 md:rounded md:border-transparent md:px-2";
    if (excluded) {
        return `${base} border-zinc-200 bg-zinc-100 text-zinc-500 line-through hover:bg-zinc-200`;
    }
    return active
        ? `${base} border-orange-200 bg-orange-100 font-semibold text-orange-800`
        : `${base} border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 md:bg-transparent`;
}

export default function TagSidebar({
    username,
    tags,
    query,
    className = "",
}: {
    username: string;
    tags: PopularTag[];
    query: string | null;
    className?: string;
}) {
    const href = (query: string | null) =>
        query ? { pathname: `/profile/${username}`, query: { query } } : `/profile/${username}`;
    const rows = sidebarTags(tags, query);
    const allActive = !hasSearch(query);
    // what's typed in the filter and whether the rest is shown, for this profile and search only: after
    // a click on a tag the list starts from the most used again
    const place = `${username}?${query ?? ""}`;
    const start = { place, typed: "", all: false };
    const [view, setView] = useState(start);
    const { typed, all } = view.place === place ? view : start;
    const found = matchTags(rows, typed);
    const top = found.filter((row, i) => i < TOP_TAGS || row.active || row.excluded);
    const more = found.length - top.length;
    const list = useRef<HTMLUListElement>(null);
    // In the phone's chip row, scroll the active tag into sight.
    useEffect(() => {
        const ul = list.current;
        const active = ul?.querySelector<HTMLElement>('[aria-current="true"]');
        if (ul && active && ul.scrollWidth > ul.clientWidth) {
            ul.scrollLeft = active.offsetLeft - ul.offsetLeft - 16;
        }
    }, [query]);
    // and when filtering, the best match
    useEffect(() => {
        const ul = list.current;
        if (ul && typed) {
            ul.scrollLeft = 0;
        }
    }, [typed]);
    return (
        <nav aria-label="Tags" className={`tag-sidebar min-w-0 ${className}`}>
            <div className="hidden px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 md:block">
                Tags
            </div>
            {rows.length > TOP_TAGS && (
                <input
                    type="search"
                    aria-label="Filter tags"
                    placeholder={`Filter ${rows.length} tags`}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={typed}
                    onChange={(event) => setView({ place, typed: event.target.value, all: false })}
                    className="mb-2 h-9 w-full rounded border border-zinc-300 bg-white px-2 text-base text-zinc-900 placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none md:h-8 md:text-sm"
                />
            )}
            {found.length === 0 && typed && (
                <p role="status" className="px-2 pb-2 text-xs text-zinc-500">
                    No tag has “{typed.trim()}” in it
                </p>
            )}
            <ul
                ref={list}
                className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:gap-0.5 md:overflow-visible md:pb-0"
            >
                <li className="shrink-0">
                    <Link
                        href={href(null)}
                        aria-current={allActive ? "true" : undefined}
                        className={rowClass(allActive)}
                    >
                        All
                    </Link>
                </li>
                {(all ? found : top).map((row) => (
                    <li key={row.tag} className="shrink-0">
                        <Link
                            href={href(row.query)}
                            aria-current={row.active ? "true" : undefined}
                            title={
                                row.excluded
                                    ? `Without ${row.tag}: click to stop leaving it out`
                                    : undefined
                            }
                            className={classNames("tag-row", rowClass(row.active, row.excluded))}
                            data-excluded={row.excluded ? "" : undefined}
                        >
                            <span className="tag-name font-mono text-[13px]">{row.tag}</span>{" "}
                            <span
                                className={`tag-count font-mono text-xs tabular-nums ${
                                    row.active ? "text-orange-700" : "text-zinc-400"
                                }`}
                            >
                                {row.count}
                            </span>
                        </Link>
                    </li>
                ))}
                {more > 0 && (
                    <li className="shrink-0">
                        <button
                            type="button"
                            onClick={() => setView({ place, typed, all: !all })}
                            className="h-9 whitespace-nowrap rounded-sm px-3 text-sm text-orange-800 hover:underline md:h-8 md:px-2"
                        >
                            {all ? "Show fewer" : `Show ${more} more`}
                        </button>
                    </li>
                )}
            </ul>
        </nav>
    );
}
