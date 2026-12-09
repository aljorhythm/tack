import Link from "next/link";
import { useRouter } from "next/router";

import type { UserType } from "../lib/accounts/account";
import NavbarInput from "./navbar-input";
import LoginLinkButton from "./login-link-button";
import useSessionUser from "../lib/client/useSessionUser";

function NavbarRight({
    isLoggedIn,
    user,
    logout,
    goToProfile,
}: {
    logout: Function;
    goToProfile: Function;
    isLoggedIn: boolean;
    user?: UserType | null;
}) {
    const item = "h-9 inline-flex items-center px-1 text-sm text-zinc-300 hover:text-white";
    return (
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            {isLoggedIn ? (
                <>
                    {user ? (
                        <button
                            type="button"
                            onClick={() => goToProfile()}
                            title={user?.username}
                            className={`${item} min-w-0 max-w-[9rem] sm:max-w-[16rem]`}
                        >
                            <span className="truncate">{user?.username}</span>
                        </button>
                    ) : (
                        <></>
                    )}
                    <LoginLinkButton />
                    <button type="button" onClick={() => logout()} className={item}>
                        Logout
                    </button>
                </>
            ) : (
                <>
                    <Link href="/login" className={item}>
                        Login
                    </Link>
                    <Link href="/signup" className={item}>
                        Sign Up
                    </Link>
                </>
            )}
        </div>
    );
}

export default function Navbar() {
    const [user, isLoggedIn, _, __, logout] = useSessionUser();
    const router = useRouter();

    function goToProfile() {
        router.push({ pathname: `/profile/${user?.username}` });
    }

    return (
        <nav className="bg-zinc-900 px-4 py-2.5 sm:px-5 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/" className="font-mono text-lg font-medium text-zinc-50 hover:text-white">
                tack<span className="text-orange-400">_</span>
            </Link>
            <div className="order-last w-full sm:order-none sm:w-auto sm:flex-1 sm:max-w-3xl">
                {isLoggedIn ? <NavbarInput username={user?.username || ""} /> : <></>}
            </div>
            <div className="ml-auto min-w-0">
                <NavbarRight
                    logout={logout}
                    goToProfile={goToProfile}
                    user={user}
                    isLoggedIn={isLoggedIn}
                />
            </div>
        </nav>
    );
}
