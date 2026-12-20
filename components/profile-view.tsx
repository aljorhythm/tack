import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import { FaCopy } from "react-icons/fa";
import { useBackend } from "../lib/client/backend";
import type { PopularTag, Tack } from "../lib/tacks/tack";
import { isEmptySearch, removeTag, searchFromQuery, searchQuery } from "../lib/tacks/tag-boxes";
import { parseTagQuery, tagQueryText } from "../lib/tacks/tag-query";
import SearchSummary from "./search-summary";
import TacksList from "./tacks-list";
import TagSidebar from "./tag-sidebar";
import { useToast } from "./toast";

// A button beside the profile's name; `name` says which, for the tests.
export function profileAction(name: string): string {
    return `${name} inline-flex h-9 w-9 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600 hover:cursor-pointer hover:bg-zinc-100 hover:text-zinc-900`;
}

// A user's tacks: tags beside them, what's searched for above them.
export default function ProfileView({
    username,
    tacks,
    query,
    tags,
    total,
    canEdit,
    canReadText,
    ownerActions,
}: {
    username: string;
    // the tacks the query finds, or all of them without one
    tacks: Tack[];
    query: string | null;
    tags: PopularTag[];
    // how many there are without a query
    total: number;
    canEdit: boolean;
    canReadText: boolean;
    // more buttons beside "copy", on your own profile
    ownerActions?: ReactNode;
}) {
    const [toast] = useToast();
    const router = useRouter();
    const { tacksHref } = useBackend();
    async function copyToClipboard() {
        await navigator.clipboard.writeText(
            tacks
                .map((t) => {
                    return `${t.title}\n${t.url}`;
                })
                .join("\n\n"),
        );

        toast("copied to clipboard", 600);
    }

    function tagOnClick(tag: string) {
        router.push(tacksHref(username, tag));
    }

    // the search in plain English; a query the boxes can't hold shows as its text
    const search = searchFromQuery(query);
    const parsedQuery = parseTagQuery(query ?? "");
    function removeFromSearch(tag: string) {
        // only shown for a search the boxes hold
        const next = searchQuery(removeTag(search!, tag));
        router.push(tacksHref(username, next || null));
    }

    return (
        <div className="profile mx-auto grid w-full min-w-0 max-w-6xl grid-cols-1 gap-x-8 gap-y-3 px-4 md:grid-cols-[240px_minmax(0,1fr)] md:grid-rows-[auto_1fr]">
            <header className="flex min-w-0 items-center justify-between gap-3 border-b border-zinc-200 pb-3 md:col-start-2 md:row-start-1">
                <div className="min-w-0">
                    <h1 className="truncate text-lg font-semibold text-zinc-900">@{username}</h1>
                    <p className="profile-summary text-xs text-zinc-500">
                        {query === null ? (
                            `${total} ${total === 1 ? "tack" : "tacks"}`
                        ) : (
                            <>
                                <span className="mr-2">
                                    showing {tacks.length} of {total}
                                </span>
                                {search && !isEmptySearch(search) ? (
                                    <SearchSummary search={search} onRemove={removeFromSearch} />
                                ) : search === null && parsedQuery ? (
                                    <span className="inline-flex flex-wrap items-center gap-2">
                                        <span className="font-mono text-zinc-700">
                                            {tagQueryText(parsedQuery)}
                                        </span>
                                        <Link
                                            href={tacksHref(username)}
                                            className="text-orange-800 hover:underline"
                                        >
                                            Clear
                                        </Link>
                                    </span>
                                ) : null}
                            </>
                        )}
                    </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                    <button
                        type="button"
                        className={profileAction("copy-to-clipboard")}
                        onClick={copyToClipboard}
                        title="copy titles and urls"
                        aria-label="copy titles and urls"
                    >
                        <FaCopy />
                    </button>
                    {ownerActions}
                </div>
            </header>
            <TagSidebar
                username={username}
                tags={tags}
                query={query}
                className="md:sticky md:top-4 md:col-start-1 md:row-span-2 md:row-start-1 md:self-start"
            />
            <div className="min-w-0 md:col-start-2">
                <TacksList
                    tagOnClick={tagOnClick}
                    tacks={tacks}
                    canEdit={canEdit}
                    canReadText={canReadText}
                />
            </div>
        </div>
    );
}
