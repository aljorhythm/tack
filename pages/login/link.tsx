import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { loginLinkUsername } from "../../lib/app/login-link";
import { getFirstParamValue } from "../../lib/web/params";

type Props = { code: string; username: string | null };

// Opening a "Log in on another device" link. It only shows who you'd log in as: link previews in
// chat apps and mail scanners open urls too, and must not use up the code. The button POSTs to
// /api/login-links/use, which does. The code is in the url, so no Referer goes anywhere.
export default function LoginLink({ code, username }: Props) {
    return (
        <div className="mx-auto w-full max-w-sm px-4 py-10 text-center">
            <Head>
                <title>Log in on this device · tagpin</title>
            </Head>
            {username === null ? (
                <>
                    <h1 className="text-lg font-semibold text-zinc-900">
                        This link has expired or was already used
                    </h1>
                    <p className="mt-2 text-sm text-zinc-500">
                        A login link works once, within 10 minutes. Make a new one on your other
                        device, or{" "}
                        <Link href="/login" className="text-orange-800 hover:underline">
                            log in
                        </Link>
                        .
                    </p>
                </>
            ) : (
                <form method="post" action="/api/login-links/use">
                    <input type="hidden" name="code" value={code} />
                    <h1 className="text-lg font-semibold text-zinc-900">Log in on this device</h1>
                    <p className="mt-2 text-sm text-zinc-500">
                        A link from your other device. It works once.
                    </p>
                    <button
                        type="submit"
                        className="mt-5 h-10 w-full rounded-md bg-orange-600 px-4 text-sm font-semibold text-zinc-950 hover:bg-orange-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
                    >
                        Log in as @{username}
                    </button>
                </form>
            )}
        </div>
    );
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ res, query }) => {
    // the code stays off other sites' Referer; the form's own POST still carries tack's Origin
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("Cache-Control", "no-store");
    const code = getFirstParamValue(query, "code") ?? "";
    return { props: { code, username: await loginLinkUsername(code) } };
};
