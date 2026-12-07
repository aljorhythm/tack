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
                <div className="place-self-center">Log in to view your tacks</div>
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
