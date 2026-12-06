import Link from "next/link";
import NotLoggedInUserClass from "./api/notLoggedInUser/notLoggedInUser";
import { findUserById } from "./api/user/persistence";
import type { PopularTag } from "./api/user/types";
import type { TackServerSidePropsContext } from "./request";
import { getTackServerSideProps } from "./request";

type Props = {
    popularTags: PopularTag[];
    username: string | null;
};

const Explore = function ({ popularTags, username }: Props) {
    // most used first, then by name (like the profile's tag sidebar)
    const tags = [...popularTags].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

    return (
        <div className="mx-auto w-full min-w-0 max-w-6xl px-4">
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

            {/* a tag opens your own profile filtered by it */}
            <ul className="popular-tags mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {username === null
                    ? null
                    : tags.map(({ tag, count }) => (
                          <li key={tag} className="min-w-0">
                              <Link
                                  href={{ pathname: `/profile/${username}`, query: { query: tag } }}
                                  className="popular-tag flex h-9 items-center justify-between gap-3 rounded border border-zinc-200 bg-white px-3 hover:border-orange-200 hover:bg-orange-50"
                              >
                                  <span className="tag truncate font-mono text-[13px] text-zinc-800">
                                      {tag}
                                  </span>
                                  <span className="count shrink-0 font-mono text-xs tabular-nums text-zinc-400">
                                      {count}
                                  </span>
                              </Link>
                          </li>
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
