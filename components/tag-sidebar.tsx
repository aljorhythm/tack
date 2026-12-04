import Link from "next/link";
import { useEffect, useRef } from "react";
import { sanitizeTag } from "../pages/api/tack/helpers";
import type { PopularTag } from "../pages/api/user/types";

export type SidebarTag = PopularTag & {
    active: boolean;
    // the query a click leads to: just this tag, or, for an active tag, the query without it
    query: string | null;
};

// The tags in a query, sanitized the way the tack filter reads them.
export function queryTags(query: string | null): string[] {
    return (query ?? "").split(" ").filter(Boolean).map(sanitizeTag);
}

// A profile's tags, most used first then by name, marked active when they are in the query.
export function sidebarTags(tags: PopularTag[], query: string | null): SidebarTag[] {
    const inQuery = queryTags(query);
    return [...tags]
        .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
        .map(({ tag, count }) => {
            const active = inQuery.includes(tag);
            const rest = inQuery.filter((t) => t !== tag);
            return {
                tag,
                count,
                active,
                query: active ? rest.join(" ") || null : tag,
            };
        });
}

function rowClass(active: boolean) {
    const base =
        "flex h-9 items-center justify-between gap-3 whitespace-nowrap rounded-sm border px-3 text-sm md:h-8 md:rounded md:border-transparent md:px-2";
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
    const allActive = queryTags(query).length === 0;
    const list = useRef<HTMLUListElement>(null);
    // In the phone's chip row, scroll the active tag into sight.
    useEffect(() => {
        const ul = list.current;
        const active = ul?.querySelector<HTMLElement>('[aria-current="true"]');
        if (ul && active && ul.scrollWidth > ul.clientWidth) {
            ul.scrollLeft = active.offsetLeft - ul.offsetLeft - 16;
        }
    }, [query]);
    return (
        <nav aria-label="Tags" className={`tag-sidebar min-w-0 ${className}`}>
            <div className="hidden px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 md:block">
                Tags
            </div>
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
                {rows.map((row) => (
                    <li key={row.tag} className="shrink-0">
                        <Link
                            href={href(row.query)}
                            aria-current={row.active ? "true" : undefined}
                            className={rowClass(row.active)}
                        >
                            <span className="tag-name font-mono text-[13px]">#{row.tag}</span>{" "}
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
            </ul>
        </nav>
    );
}
