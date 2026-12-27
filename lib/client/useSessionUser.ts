import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import api from "./api";
import { USER } from "../accounts/account";
import type { UserType } from "../accounts/account";
import { returnPath } from "../web/return-path";

const STORED_USER = "sessionUser";

// The user kept from the last page; none if nothing is kept, or what is kept isn't a user (garbage,
// or kept by an older version of tack).
function storedUser(): UserType | null {
    try {
        return USER.parse(JSON.parse(localStorage.getItem(STORED_USER) ?? "null"));
    } catch {
        return null;
    }
}

// Who is signed in. The session cookie is HttpOnly, so the page asks the server (/api/user), again
// after each navigation (logging in moves on without reloading); the answer is kept in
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
        void (async () => {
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
            void router.push(returnPath(router.query.next));
        } catch (refused) {
            // the server's reason (too many tries), or that the email or password is wrong
            setLoginErrorMessage(refused instanceof Error ? refused.message : "Login unsuccessful");
        }
    }

    return [user, !!user, login, loginErrorMessage, logout];
}
