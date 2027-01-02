import Head from "next/head";
import Link from "next/link";

// An address with nothing at it: mistyped, or a profile nobody has.
export default function NotFound() {
    return (
        <div className="mx-auto w-full max-w-sm px-4 py-10">
            <Head>
                <title>Page not found · tagpin</title>
            </Head>
            <h1 className="text-lg font-semibold text-zinc-900">Page not found</h1>
            <p className="mt-2 text-sm text-zinc-500">
                There&apos;s nothing at this address. Check it for a typo.
            </p>
            <Link
                href="/"
                className="mt-2 inline-block py-2 text-sm text-orange-800 underline hover:text-orange-900"
            >
                Go to tagpin&apos;s home page
            </Link>
        </div>
    );
}
