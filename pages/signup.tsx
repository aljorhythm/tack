import type { GetServerSideProps, NextPage } from "next";
import { useRouter } from "next/router";
import { useState } from "react";
import GoogleButton from "../components/google-button";
import { googleClient } from "../lib/identity/google";
import api from "../lib/client/api";
import { SignUpRefusedError } from "../lib/accounts/account";
import { passwordSignUpOpen } from "../lib/accounts/sign-up";

type Props = { google: boolean; withPassword: boolean };

const Signup: NextPage<Props> = ({ google, withPassword }) => {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [username, setUsername] = useState("");
    const [errorMessage, setErrorMessage] = useState("");

    async function signUp() {
        try {
            await api.signUp(email, password, username);
            void router.push("/login");
        } catch (refused) {
            if (!(refused instanceof SignUpRefusedError)) {
                throw refused;
            }
            setErrorMessage(
                Object.values(refused.errors)
                    .map((e) => `${e}.`)
                    .join(" "),
            );
        }
    }

    // on prod, accounts are made with Google only (passwordSignUpOpen)
    if (!withPassword) {
        return (
            <div className="place-self-center w-96">
                <p className="mb-6 text-sm text-zinc-700">Sign up with your Google account.</p>
                <GoogleButton alone />
            </div>
        );
    }

    return (
        <div className="place-self-center w-96">
            {google && <GoogleButton />}
            <div>
                <label
                    htmlFor="email"
                    className="block mb-2 text-sm font-medium text-gray-900 dark:text-gray-300"
                >
                    Choose Username
                </label>
                <input
                    type="text"
                    id="username"
                    className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-slate-500 focus:border-slate-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white dark:focus:ring-slate-500 dark:focus:border-slate-500"
                    placeholder="Username"
                    onChange={(e) => setUsername(e.target.value)}
                    required
                />
            </div>
            <div>
                <label
                    htmlFor="email"
                    className="block mb-2 text-sm font-medium text-gray-900 dark:text-gray-300"
                >
                    Email
                </label>
                <input
                    type="text"
                    id="email"
                    className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-slate-500 focus:border-slate-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white dark:focus:ring-slate-500 dark:focus:border-slate-500"
                    placeholder="Email"
                    onChange={(e) => setEmail(e.target.value)}
                    required
                />
            </div>
            <div className="mb-6">
                <label
                    htmlFor="password"
                    className="block mb-2 text-sm font-medium text-gray-900 dark:text-gray-300"
                >
                    Password
                </label>
                <input
                    type="password"
                    id="password"
                    className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-slate-500 focus:border-slate-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white dark:focus:ring-slate-500 dark:focus:border-slate-500"
                    placeholder="•••••••••"
                    onChange={(e) => setPassword(e.target.value)}
                    required
                />
            </div>

            <button
                className="px-4 py-1 text-sm text-slate-600 font-semibold rounded-full border border-slate-200 hover:text-white hover:bg-slate-600 hover:border-transparent focus:outline-none focus:ring-2 focus:ring-slate-600 focus:ring-offset-2"
                onClick={() => void signUp()}
            >
                Sign Up
            </button>

            <div className="error-message">{errorMessage}</div>
        </div>
    );
};

export const getServerSideProps: GetServerSideProps<Props> = async () => ({
    props: { google: googleClient() !== null, withPassword: passwordSignUpOpen() },
});

export default Signup;
