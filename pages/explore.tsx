import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import TagTile from "../components/tag-tile";
import NotLoggedInUserClass from "../lib/app/visitor";
import { findUserById } from "../lib/app/user";
import type { PopularTag } from "../lib/tacks/tack";
import type { TackServerSidePropsContext } from "../lib/web/request";
import { getTackServerSideProps } from "../lib/web/request";

type Props = {
    popularTags: PopularTag[];
    username: string | null;
};

const Explore = function ({ popularTags, username }: Props) {
    const router = useRouter();
    // most used first, then by name (like the profile's tag sidebar)
    const tags = [...popularTags].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

    return (
        <div className="mx-auto w-full min-w-0 max-w-6xl px-4">
            <Head>
                <title>Your tags · tagpin</title>
            </Head>
            <header className="border-b border-zinc-200 pb-3">
                <h1 className="text-lg font-semibold text-zinc-900">Your tags</h1>
                <p className="text-xs text-zinc-500">
                    {username === null ? (
                        <>
                            <Link href="/login" className="text-orange-800 hover:underline">
                                Log in
                            </Link>{" "}
                            to see your tags
                        </>
                    ) : (
                        `${tags.length} ${tags.length === 1 ? "tag" : "tags"}, most used first`
                    )}
                </p>
            </header>

            {/* a tag opens your own profile filtered by it; its pencil renames or merges it */}
            <ul className="popular-tags mt-3 grid grid-cols-1 items-start gap-1.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {username === null
                    ? null
                    : tags.map(({ tag, count }) => (
                          <TagTile
                              key={tag}
                              tag={tag}
                              count={count}
                              username={username}
                              otherTags={new Set(tags.map((t) => t.tag).filter((t) => t !== tag))}
                              onRenamed={() =>
                                  void router.replace(router.asPath, undefined, { scroll: false })
                              }
                          />
                      ))}
            </ul>
        </div>
    );
};

export default Explore;

export const getServerSideProps = getTackServerSideProps(
    async (context: TackServerSidePropsContext) => {
        const popularTags = await context.user?.getMyPopularTags();
        const props: Props = {
            popularTags: popularTags || [],
            username: context.user?.toObject().username ?? null,
        };
        return { props };
    },
    findUserById,
    NotLoggedInUserClass,
);
