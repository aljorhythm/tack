import Head from "next/head";
import Link from "next/link";

// A page whose server code failed. Not a 500.tsx: Next makes that a static file, and since the app has
// rewrites, the browser then draws the page that failed over it, without its data. getInitialProps
// keeps this one from being static.
export default function ServerError() {
    return (
        <div className="mx-auto w-full max-w-sm px-4 py-10">
            <Head>
                <title>Something went wrong · tagpin</title>
            </Head>
            <h1 className="text-lg font-semibold text-zinc-900">Something went wrong</h1>
            <p className="mt-2 text-sm text-zinc-500">
                It&apos;s tagpin&apos;s fault, not yours. Wait a moment, then reload this page.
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

ServerError.getInitialProps = () => ({});
