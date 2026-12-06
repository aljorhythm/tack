import type { GetServerSidePropsResult } from "next";
import NotLoggedInUserClass from "../api/notLoggedInUser/notLoggedInUser";
import { findUserById } from "../api/user/persistence";
import type { TackServerSidePropsContext } from "../request";
import { getFirstParamValue, getTackServerSideProps } from "../request";

// The old search page is gone: navbar search and your profile's tag filter replace it. Old links
// redirect to your own profile, filtered by the same query; logged out, to home.
export function searchRedirect(username: string | null, query: string | null): string {
    if (!username) {
        return "/";
    }
    const profile = `/profile/${encodeURIComponent(username)}`;
    return query ? `${profile}?${new URLSearchParams({ query })}` : profile;
}

export const getServerSideProps = getTackServerSideProps(
    async (context: TackServerSidePropsContext): Promise<GetServerSidePropsResult<{}>> => {
        const username = context.user?.toObject().username ?? null;
        const query = getFirstParamValue(context.query, "query");
        return { redirect: { destination: searchRedirect(username, query), permanent: false } };
    },
    findUserById,
    NotLoggedInUserClass,
);

export default function Search() {
    return null;
}
