import type { GetServerSidePropsResult } from "next";
import Link from "next/link";
import { findUserById } from "../lib/app/user";
import type { TackServerSidePropsContext } from "../lib/web/request";
import { getTackServerSideProps } from "../lib/web/request";
import NotLoggedInUserClass from "../lib/app/visitor";

const link = "text-orange-800 underline hover:text-orange-900";

// Home: signed in, your tacks (your profile); logged out, what tack is, for people and agents.
export default function Index() {
    return (
        <div className="mx-auto w-full max-w-xl px-4 py-8 text-sm leading-6 text-zinc-700">
            <h1 className="text-lg font-semibold text-zinc-900">tagpin saves links with tags</h1>
            <p className="mt-2">
                Pin a url with a few tags, find links again by their tags, and keep your data: all
                of it can be downloaded and imported again.
            </p>
            <p className="mt-2">
                <Link href="/signup" className={link}>
                    Sign up
                </Link>{" "}
                or{" "}
                <Link href="/login" className={link}>
                    log in
                </Link>{" "}
                to see your pins. Scripts and agents can use tagpin too: the{" "}
                <Link href="/docs" className={link}>
                    docs
                </Link>{" "}
                have its API.
            </p>
        </div>
    );
}

export const getServerSideProps = getTackServerSideProps(
    async (context: TackServerSidePropsContext): Promise<GetServerSidePropsResult<{}>> => {
        const username = context.user?.toObject().username;
        if (username) {
            const destination = `/profile/${encodeURIComponent(username)}`;
            return { redirect: { destination, permanent: false } };
        }
        return { props: {} };
    },
    findUserById,
    NotLoggedInUserClass,
);
