import type { GetServerSidePropsResult } from "next";
import { findUserById } from "../lib/app/user";
import NotLoggedInUserClass from "../lib/app/visitor";
import useSessionUser from "../lib/client/useSessionUser";
import LoginLinkButton from "../components/login-link-button";
import type { TackServerSidePropsContext } from "../lib/web/request";
import { getTackServerSideProps } from "../lib/web/request";

type Props = { username: string };

// Your name in the header opens this: what you do now and then with your account.
export default function Settings({ username }: Props) {
    const [, , , , logout] = useSessionUser();
    return (
        <div className="mx-auto w-full min-w-0 max-w-3xl px-4">
            <header className="border-b border-zinc-200 pb-3">
                <h1 className="text-lg font-semibold text-zinc-900">Settings</h1>
                <p className="truncate text-xs text-zinc-500">@{username}</p>
            </header>
            <section className="flex items-center justify-between gap-3 border-b border-zinc-200 py-3">
                <div className="min-w-0">
                    <h2 className="text-sm font-medium text-zinc-900">Log in on another device</h2>
                    <p className="text-xs text-zinc-500">
                        A link and QR code for a phone or another browser, that work once
                    </p>
                </div>
                <LoginLinkButton />
            </section>
            <section className="flex items-center justify-between gap-3 border-b border-zinc-200 py-3">
                <div className="min-w-0">
                    <h2 className="text-sm font-medium text-zinc-900">Log out</h2>
                    <p className="text-xs text-zinc-500">Of tack, in this browser</p>
                </div>
                <button
                    type="button"
                    onClick={() => logout()}
                    className="h-9 shrink-0 rounded border border-zinc-200 bg-white px-3 text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
                >
                    Log out
                </button>
            </section>
        </div>
    );
}

export const getServerSideProps = getTackServerSideProps(
    async (context: TackServerSidePropsContext): Promise<GetServerSidePropsResult<Props>> => {
        const username = context.user?.toObject().username;
        if (!username) {
            return { redirect: { destination: "/login", permanent: false } };
        }
        return { props: { username } };
    },
    findUserById,
    NotLoggedInUserClass,
);
