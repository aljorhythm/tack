import type { GetServerSidePropsResult } from "next";
import { findUserById } from "../lib/app/user";
import type { TackServerSidePropsContext } from "../lib/web/request";
import { getTackServerSideProps } from "../lib/web/request";
import NotLoggedInUserClass from "../lib/app/visitor";

// Home: signed in, your tacks (your profile); logged out, a prompt to log in.
export default function Index() {
    return <div className="place-self-center">Log in to view your tacks</div>;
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
