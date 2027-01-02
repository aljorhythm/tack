import type { GetServerSidePropsResult } from "next";
import Head from "next/head";
import Link from "next/link";
import { findUserById } from "../lib/app/user";
import type { TackServerSidePropsContext } from "../lib/web/request";
import { getTackServerSideProps } from "../lib/web/request";
import NotLoggedInUserClass from "../lib/app/visitor";

const link = "text-orange-800 underline hover:text-orange-900";

// Home: signed in, your tacks (your profile); logged out, what tack is, for people and agents.
export default function Index() {
    return (
        <div className="mx-auto w-full max-w-4xl px-4 py-8 text-sm leading-6 text-zinc-700">
            <Head>
                <title>tagpin: save links with tags</title>
            </Head>
            <div className="mx-auto max-w-xl">
                <h1 className="text-lg font-semibold text-zinc-900">
                    tagpin saves links with tags
                </h1>
                <p className="mt-2">
                    Pin a url with a few tags, find links again by their tags, and keep your data:
                    all of it can be downloaded and imported again.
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
            {/* the demo account (tagpin-seed), logged in, at 1100x620 and 390x640: take them again when
                the profile looks different */}
            <picture>
                <source media="(min-width: 640px)" srcSet="/home-desktop.webp" />
                <img
                    src="/home-phone.webp"
                    alt="A profile in tagpin: saved links, each with its tags and date, and the tags to filter them by"
                    className="mt-8 aspect-[390/640] w-full rounded-lg border border-zinc-200 shadow-md sm:aspect-[1100/620]"
                />
            </picture>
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
