import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import api from "./api";
import type { UserType } from "../accounts/account";

const STORED_USER = "sessionUser";

function storedUser(): UserType | null {
    const stored = localStorage.getItem(STORED_USER);
    return stored ? JSON.parse(stored) : null;
}

// Who is signed in. The session cookie is HttpOnly, so the page asks the server (/api/user), again
// after each navigation (logging in moves to / without reloading); the answer is kept in
// localStorage so the next page shows the user before the server answers.
export default function useSessionUser(): [
    user: UserType | null,
    isLoggedIn: boolean,
    login: (email: string, password: string) => Promise<void>,
    loginErrorMessage: string | null,
    logout: () => Promise<void>,
] {
    const [user, setUser] = useState<null | UserType>(null);
    const [loginErrorMessage, setLoginErrorMessage] = useState<string | null>(null);
    const router = useRouter();

    useEffect(() => {
        (async () => {
            // after hydration: the server render has no localStorage
            setUser(storedUser());
            const me = await api.getMe();
            if (me) {
                localStorage.setItem(STORED_USER, JSON.stringify(me));
            } else {
                localStorage.removeItem(STORED_USER);
            }
            setUser(me);
        })();
    }, [router.asPath]);

    async function logout() {
        await api.logout();
        localStorage.removeItem(STORED_USER);
        router.reload();
    }

    async function login(email: string, password: string) {
        try {
            await api.login(email, password);
            setLoginErrorMessage(null);
            router.push("/");
        } catch (refused) {
            // the server says why when it's not the email or password (too many tries)
            const { error } = (refused ?? {}) as { error?: string };
            setLoginErrorMessage(error ?? "Login unsuccessful");
        }
    }

    return [user, !!user, login, loginErrorMessage, logout];
}
