import type { NextPage } from "next";
import { useRouter } from "next/router";
import type { ChangeEvent } from "react";
import { FaCopy, FaDownload, FaUpload } from "react-icons/fa";
import TacksList from "../../components/tacks-list";
import Link from "next/link";
import TagSidebar, { hasSearch } from "../../components/tag-sidebar";
import { countTags } from "../../lib/tacks/tags";
import SearchSummary from "../../components/search-summary";
import { isEmptySearch, removeTag, searchFromQuery, searchQuery } from "../../lib/tacks/tag-boxes";
import { parseTagQuery, tagQueryText } from "../../lib/tacks/tag-query";
import { useToast } from "../../components/toast";
import api from "../../lib/client/api";
import { errorMessage } from "../../lib/shared/error-message";
import NotLoggedInUserClass from "../../lib/app/visitor";
import type { Tack } from "../../lib/tacks/tack";
import { findUserById } from "../../lib/app/user";
import type { UserType } from "../../lib/accounts/account";
import type { PopularTag } from "../../lib/tacks/tack";
import type { TackServerSidePropsContext } from "../../lib/web/request";
import { getTackServerSideProps } from "../../lib/web/request";
import { getFirstParamValue } from "../../lib/web/params";

type Props = {
    // whose profile: sent to every visitor, so never the email
    user: Pick<UserType, "id" | "username">;
    tacks: Tack[];
    key: string | null;
    query: string | null;
    tags: PopularTag[];
    total: number;
    isOwner: boolean;
    // someone is signed in (the owner or not): they can read a tack's text
    isSignedIn: boolean;
};

const Profile: NextPage<Props> = ({
    user,
    tacks,
    query,
    tags,
    total,
    isOwner,
    isSignedIn,
}: Props) => {
    const [toast] = useToast();
    const router = useRouter();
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

    async function importFile(event: ChangeEvent<HTMLInputElement>) {
        const input = event.target;
        const file = input.files?.[0];
        if (!file) {
            return;
        }
        try {
            const { imported, skipped } = await api.importTacks(JSON.parse(await file.text()));
            toast(
                `imported ${imported} tacks` + (skipped ? `, ${skipped} already there` : ""),
                3000,
            );
            router.replace(router.asPath);
        } catch (e) {
            toast(`import failed: ${errorMessage(e)}`, 5000);
        } finally {
            input.value = "";
        }
    }

    const actionClass =
        "inline-flex h-9 w-9 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-600 hover:cursor-pointer hover:bg-zinc-100 hover:text-zinc-900";

    function tagOnClick(tag: string) {
        router.push({
            pathname: `/profile/${user.username}`,
            query: {
                query: tag,
            },
        });
    }

    // the search in plain English; a query the boxes can't hold shows as its text
    const search = searchFromQuery(query);
    const parsedQuery = parseTagQuery(query ?? "");
    function removeFromSearch(tag: string) {
        const next = search ? searchQuery(removeTag(search, tag)) : "";
        router.push(
            next
                ? { pathname: `/profile/${user.username}`, query: { query: next } }
                : { pathname: `/profile/${user.username}` },
        );
    }

    return (
        <div className="profile mx-auto grid w-full min-w-0 max-w-6xl grid-cols-1 gap-x-8 gap-y-3 px-4 md:grid-cols-[240px_minmax(0,1fr)] md:grid-rows-[auto_1fr]">
            <header className="flex min-w-0 items-center justify-between gap-3 border-b border-zinc-200 pb-3 md:col-start-2 md:row-start-1">
                <div className="min-w-0">
                    <h1 className="truncate text-lg font-semibold text-zinc-900">
                        @{user?.username}
                    </h1>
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
                                            href={`/profile/${user.username}`}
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
                        className={`copy-to-clipboard ${actionClass}`}
                        onClick={copyToClipboard}
                        title="copy titles and urls"
                        aria-label="copy titles and urls"
                    >
                        <FaCopy />
                    </button>
                    {isOwner ? (
                        <>
                            <a
                                className={`export-tacks ${actionClass}`}
                                href="/api/user/export"
                                download
                                title="download all my tacks"
                                aria-label="download all my tacks"
                            >
                                <FaDownload />
                            </a>
                            <label
                                className={`import-tacks ${actionClass}`}
                                title="import tacks from a downloaded file"
                                aria-label="import tacks from a downloaded file"
                            >
                                <FaUpload />
                                <input
                                    type="file"
                                    accept="application/json,.json"
                                    className="hidden"
                                    onChange={importFile}
                                />
                            </label>
                        </>
                    ) : (
                        <></>
                    )}
                </div>
            </header>
            <TagSidebar
                username={user.username}
                tags={tags}
                query={query}
                className="md:sticky md:top-4 md:col-start-1 md:row-span-2 md:row-start-1 md:self-start"
            />
            <div className="min-w-0 md:col-start-2">
                <TacksList
                    tagOnClick={tagOnClick}
                    tacks={tacks}
                    canEdit={isOwner}
                    canReadText={isSignedIn}
                />
            </div>
        </div>
    );
};

export const getServerSideProps = getTackServerSideProps(
    async (context: TackServerSidePropsContext) => {
        const username = getFirstParamValue(context.params, "username");

        const profileUser: UserType = await (async function (): Promise<UserType> {
            if (!username) {
                throw "username not specified";
            }
            if (context.user) {
                const retrievedUser = await context.user?.getUserByUsername(username);
                if (!retrievedUser) {
                    throw { user_not_found: username };
                }
                return retrievedUser.toObject();
            }
            const retrievedUser = await context.notLoggedInUser?.getUserByUsername(username);
            if (!retrievedUser) {
                throw { user_not_found: username };
            }
            return retrievedUser.toObject();
        })();

        const query = getFirstParamValue(context.query, "query");

        const tacks = await (async function (): Promise<Tack[]> {
            if (!username) {
                throw "username not specified";
            }
            if (context.user) {
                return await context.user.getTacksByUserId(profileUser.id, query);
            }
            return context.notLoggedInUser!.getTacksByUserId(profileUser.id, query);
        })();
        // the tack count, and the tags of the tacks found (all of them without a query), readable by
        // anyone like the profile itself
        const reader = context.user ?? context.notLoggedInUser!;
        const [tags, total] = await Promise.all([
            hasSearch(query) ? countTags(tacks) : reader.getTagCountsByUserId(profileUser.id),
            reader.countTacksByUserId(profileUser.id),
        ]);
        const isOwner = context.user?.toObject().id === profileUser.id;
        const props: Props = {
            user: { id: profileUser.id, username: profileUser.username },
            tacks,
            key: query,
            query,
            tags,
            total,
            isOwner,
            isSignedIn: Boolean(context.user),
        };
        return { props };
    },
    findUserById,
    NotLoggedInUserClass,
);

export default Profile;
