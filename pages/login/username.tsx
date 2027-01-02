import type { GetServerSideProps } from "next";
import Head from "next/head";
import { useRouter } from "next/router";
import { useState } from "react";
import type { FormEvent } from "react";
import { findUserById } from "../../lib/app/user";
import api from "../../lib/client/api";
import { getSessionUser } from "../../lib/web/request";
import { errorMessage } from "../../lib/shared/error-message";
import { returnPath } from "../../lib/web/return-path";

// The last step of a first sign-in with Google. Every other page leads here until it's done.
export default function ChooseUsername() {
    const router = useRouter();
    const [username, setUsername] = useState("");
    const [error, setError] = useState("");

    async function choose(e: FormEvent) {
        e.preventDefault();
        try {
            const chosen = await api.chooseUsername(username);
            // back to the app they were connecting, if that's how they came
            const next = returnPath(router.query.next);
            void router.push(next === "/" ? `/profile/${chosen}` : next);
        } catch (refused) {
            setError(errorMessage(refused));
        }
    }

    return (
        <form
            onSubmit={(event) => void choose(event)}
            className="mx-auto w-full max-w-sm px-4 py-10"
        >
            <Head>
                <title>Choose your username · tagpin</title>
            </Head>
            <h1 className="text-lg font-semibold text-zinc-900">Choose your username</h1>
            <p className="mt-2 text-sm text-zinc-500">
                Letters and numbers. It&apos;s in your profile&apos;s address, which anyone can
                open, and can&apos;t be changed later.
            </p>
            <label htmlFor="username" className="mt-5 block text-sm font-medium text-zinc-900">
                Username
            </label>
            <input
                id="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoFocus
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-base text-zinc-900 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
            />
            {error && (
                <p role="alert" className="mt-2 text-sm text-red-700">
                    {error}
                </p>
            )}
            <button
                type="submit"
                className="mt-5 h-10 w-full rounded-md bg-orange-600 px-4 text-sm font-semibold text-zinc-950 hover:bg-orange-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
            >
                Continue
            </button>
        </form>
    );
}

export const getServerSideProps: GetServerSideProps = async ({ req }) => {
    const user = await getSessionUser(req, findUserById);
    if (user?.usernamePending) {
        return { props: {} };
    }
    return { redirect: { destination: user ? "/" : "/login", permanent: false } };
};
