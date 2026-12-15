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
    const item = "h-10 inline-flex items-center px-1 text-sm text-zinc-300 hover:text-white";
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
        // a phone: the logo and account links, then the field on a row of its own. Wider: three
        // columns, the field in the middle one; the side ones are always equal, so the field stays
        // in the centre of the page whatever is on either side
        <nav className="bg-zinc-900 px-4 py-2.5 sm:px-5 flex flex-wrap items-center gap-x-5 gap-y-2 md:grid md:grid-cols-[minmax(0,1fr)_min(44rem,56%)_minmax(0,1fr)]">
            <Link
                href="/"
                className="font-mono text-lg font-medium text-zinc-50 hover:text-white md:justify-self-start"
            >
                tack<span className="text-orange-400">_</span>
            </Link>
            <div className="order-last w-full md:order-none">
                {isLoggedIn ? <NavbarInput username={user?.username || ""} /> : <></>}
            </div>
            {/* fills its column, so a long username is cut short rather than spilling over */}
            <div className="ml-auto min-w-0 md:ml-0 md:flex md:justify-end">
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
