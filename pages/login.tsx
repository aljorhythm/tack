import type { GetServerSideProps, NextPage } from "next";
import Head from "next/head";
import { useState } from "react";
import type { FormEvent } from "react";
import GoogleButton from "../components/google-button";
import { googleClient } from "../lib/identity/google";
import useSessionUser from "../lib/client/useSessionUser";

type Props = { google: boolean; googleFailed: boolean };

const Login: NextPage<Props> = ({ google, googleFailed }) => {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [_, isLoggedIn, hookLogin, loginErrorMessage] = useSessionUser();

    function login(e: FormEvent) {
        e.preventDefault();
        void hookLogin(email, password);
    }

    return (
        <div className="mx-auto w-full max-w-sm px-4">
            <Head>
                <title>Log in · tagpin</title>
            </Head>
            {!isLoggedIn ? (
                <>
                    <h1 className="mb-4 text-lg font-semibold text-zinc-900">Log in</h1>
                    {googleFailed && (
                        <p role="alert" className="mb-4 text-sm text-red-700">
                            Google sign-in didn&apos;t work. Try again, or log in with your
                            password.
                        </p>
                    )}
                    {google && <GoogleButton />}
                    <form onSubmit={login}>
                        <div>
                            <label
                                htmlFor="email"
                                className="block text-sm font-medium text-zinc-900"
                            >
                                Email
                            </label>
                            <input
                                type="email"
                                id="email"
                                autoComplete="username"
                                className="mt-1 h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-base text-zinc-900 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                                placeholder="Email"
                                onChange={(e) => setEmail(e.target.value)}
                                value={email}
                                required
                            />
                        </div>
                        <div className="mb-5 mt-4">
                            <label
                                htmlFor="password"
                                className="block text-sm font-medium text-zinc-900"
                            >
                                Password
                            </label>
                            <input
                                type="password"
                                id="password"
                                autoComplete="current-password"
                                className="mt-1 h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-base text-zinc-900 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                                placeholder="•••••••••"
                                onChange={(e) => setPassword(e.target.value)}
                                value={password}
                                required
                            />
                        </div>

                        {loginErrorMessage && (
                            <p role="alert" className="mb-4 text-sm text-red-700">
                                {loginErrorMessage}
                            </p>
                        )}
                        <button
                            className="h-10 w-full rounded-md bg-orange-600 px-4 text-sm font-semibold text-zinc-950 hover:bg-orange-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
                            type="submit"
                        >
                            Login
                        </button>
                    </form>
                </>
            ) : (
                <></>
            )}
        </div>
    );
};

// Google (or Better Auth) sends a sign-in that failed back here with ?error=
export const getServerSideProps: GetServerSideProps<Props> = async ({ query }) => ({
    props: { google: googleClient() !== null, googleFailed: query.error !== undefined },
});

export default Login;
