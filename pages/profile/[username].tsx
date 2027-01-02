import type { NextPage } from "next";
import { useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import TacksList, { withDeleted } from "../../components/tacks-list";
import NoTacks from "../../components/no-tacks";
import Link from "next/link";
import TagSidebar, { hasSearch } from "../../components/tag-sidebar";
import { countTags } from "../../lib/tacks/tags";
import CopyButton from "../../components/copy-button";
import SearchSummary from "../../components/search-summary";
import { isEmptySearch, removeTag, searchFromQuery, searchQuery } from "../../lib/tacks/tag-boxes";
import { parseTagQuery, tagQueryText } from "../../lib/tacks/tag-query";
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
    const router = useRouter();
    // deleted here, and not put back
    const [deleted, setDeleted] = useState<Tack[]>([]);
    const kept = tacks.filter(({ id }) => !deleted.some((tack) => tack.id === id));
    // the server's count, less those deleted since it counted
    const left = total - (tacks.length - kept.length);
    function tagOnClick(tag: string) {
        void router.push({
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
        void router.push(
            next
                ? { pathname: `/profile/${user.username}`, query: { query: next } }
                : { pathname: `/profile/${user.username}` },
        );
    }

    const asked = parsedQuery ? `${tagQueryText(parsedQuery)} · ` : "";
    return (
        <div className="profile mx-auto grid w-full min-w-0 max-w-6xl grid-cols-1 gap-x-8 gap-y-3 px-4 md:grid-cols-[240px_minmax(0,1fr)] md:grid-rows-[auto_1fr]">
            <Head>
                <title>{`${asked}@${user.username} · tagpin`}</title>
            </Head>
            <header className="flex min-w-0 items-center justify-between gap-3 border-b border-zinc-200 pb-3 md:col-start-2 md:row-start-1">
                <div className="min-w-0">
                    <h1 className="truncate text-lg font-semibold text-zinc-900">
                        @{user?.username}
                    </h1>
                    <p className="profile-summary text-xs text-zinc-500">
                        {query === null ? (
                            `${left} ${left === 1 ? "pin" : "pins"}`
                        ) : (
                            <>
                                <span className="mr-2">
                                    showing {kept.length} of {left}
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

                <CopyButton
                    text={kept.map(({ title, url }) => `${title}\n${url}`).join("\n\n")}
                    name="Copy list of titles and urls"
                    label="Copy list"
                />
            </header>
            <TagSidebar
                username={user.username}
                tags={tags}
                query={query}
                className="md:sticky md:top-4 md:col-start-1 md:row-span-2 md:row-start-1 md:self-start"
            />
            <div className="min-w-0 md:col-start-2">
                {tacks.length === 0 && (
                    <NoTacks username={user.username} total={total} isOwner={isOwner} />
                )}
                <TacksList
                    tagOnClick={tagOnClick}
                    tacks={withDeleted(tacks, deleted)}
                    canEdit={isOwner}
                    canReadText={isSignedIn}
                    onDelete={(tack) => setDeleted((others) => [...others, tack])}
                    onRestore={({ id }) => {
                        setDeleted((others) => others.filter((tack) => tack.id !== id));
                        void router.replace(router.asPath, undefined, { scroll: false });
                    }}
                />
            </div>
        </div>
    );
};

export const getServerSideProps = getTackServerSideProps(
    async (context: TackServerSidePropsContext) => {
        const username = getFirstParamValue(context.params, "username");

        if (!username) {
            throw new Error("username not specified");
        }
        // whoever is looking: a profile is readable by anyone
        const reader = context.user ?? context.notLoggedInUser;
        if (!reader) {
            throw new Error("nobody to read the profile as");
        }
        const found = await reader.getUserByUsername(username);
        if (!found) {
            return { notFound: true };
        }
        const profileUser = found.toObject();

        const query = getFirstParamValue(context.query, "query");
        const tacks = await reader.getTacksByUserId(profileUser.id, query);
        // the tack count, and the tags of the tacks found (all of them without a query)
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
