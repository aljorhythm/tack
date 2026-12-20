import Link from "next/link";
import { findUserById } from "../lib/app/user";
import type { TackServerSidePropsContext } from "../lib/web/request";
import { getTackServerSideProps } from "../lib/web/request";
import NotLoggedInUserClass from "../lib/app/visitor";

export type Props = {
    isLoggedIn: boolean;
};

export default function Index(args: Props) {
    const { isLoggedIn } = args;
    return (
        <>
            {isLoggedIn ? (
                <div className="place-self-center">Welcome!</div>
            ) : (
                <div className="place-self-center text-center">
                    <p>Log in to view your tacks</p>
                    <p className="mt-2 text-sm text-zinc-500">
                        New here?{" "}
                        <Link href="/demo" className="text-orange-800 hover:underline">
                            Try the demo
                        </Link>
                        , no account needed.
                    </p>
                </div>
            )}
        </>
    );
}

export const getServerSideProps = getTackServerSideProps(
    async (context: TackServerSidePropsContext) => {
        const indexProps: Props = { isLoggedIn: !!context.user };
        return { props: indexProps };
    },
    findUserById,
    NotLoggedInUserClass,
);
