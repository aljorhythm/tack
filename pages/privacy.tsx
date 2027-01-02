import type { NextPage } from "next";
import Head from "next/head";
import type { ReactNode } from "react";

const ISSUES = "https://github.com/aljorhythm/tagpin/issues";

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-3">
            <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
            {children}
        </section>
    );
}

// Google links to this page from its sign-in screen (docs/google-sign-in.md). Keep it true: change
// it, and its date, with what tack stores or shows.
const Privacy: NextPage = () => (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 text-sm leading-relaxed text-zinc-700">
        <Head>
            <title>Privacy policy · tagpin</title>
        </Head>
        <header className="space-y-1">
            <h1 className="text-xl font-semibold text-zinc-900">Privacy policy</h1>
            <p>What tagpin keeps about you, and who can see it. Last changed 2 January 2027.</p>
        </header>
        <Section title="What anyone can see">
            <p>
                Your profile is public: your username, and every link you pin with its title, tags
                and date. Don&apos;t pin a link you want to keep private.
            </p>
        </Section>
        <Section title="What tagpin keeps">
            <ul className="list-disc space-y-2 pl-5">
                <li>Your email, your username, and your pins.</li>
                <li>Your password, if you set one, only as a hash: it can&apos;t be read back.</li>
                <li>
                    If you sign in with Google: your name, your email, the address of your Google
                    picture, your Google account&apos;s id, and the sign-in tokens Google gives
                    tagpin. tagpin asks for nothing else in your Google account, and uses these only
                    to sign you in.
                </li>
                <li>
                    For each login: a cookie in your browser, and your IP address and browser type.
                    Logging out removes them.
                </li>
                <li>
                    For each API key you make and app you connect: its name, what it may do, and
                    when it was made and last used. The key itself only as a hash. Revoking or
                    disconnecting it removes them.
                </li>
                <li>
                    If you connect Telegram: your Telegram account&apos;s id and name, when you
                    connected it, and the last link you sent the bot. Disconnecting it in settings
                    removes them.
                </li>
            </ul>
        </Section>
        <Section title="The Chrome extension">
            <p>
                When you press its button, it reads the address and title of the tab you&apos;re on,
                and asks tagpin whether you&apos;re logged in. The address isn&apos;t sent until you
                press &ldquo;Pin this page&rdquo;: then tagpin gets it with the tags you typed, and
                keeps them as a pin. The title is only shown to you. It doesn&apos;t read
                what&apos;s on the page, your other tabs or your history, and it stores nothing in
                your browser.
            </p>
            <p>
                tagpin&apos;s use of what it gets from the extension follows the{" "}
                <a
                    href="https://developer.chrome.com/docs/webstore/program-policies/user-data-faq"
                    className="text-orange-800 underline"
                >
                    Chrome Web Store User Data Policy
                </a>
                , including the Limited Use requirements: it&apos;s used to keep your pins, and
                never for advertising.
            </p>
        </Section>
        <Section title="Who else handles it">
            <p>
                tagpin runs on Railway and keeps its data in MongoDB Atlas. They handle it to run
                tagpin, and may keep logs of their own. tagpin doesn&apos;t sell your data or share
                it with anyone else.
            </p>
            <p>
                An app you connect, like Claude, gets your pins when it asks for them, until you
                disconnect it in settings. What it does with them is up to its own policy.
            </p>
            <p>
                If you connect Telegram, what you send tagpin&apos;s bot goes through Telegram.
                Telegram can read what you send a bot. tagpin keeps the links you send and their
                tags, as pins, and nothing else you write.
            </p>
            <p>
                When you pin a link, tagpin&apos;s server opens that page to read its title. The
                site sees tagpin, not you.
            </p>
        </Section>
        <Section title="Taking or deleting your data">
            <p>
                Delete a pin, or download all of them as one file, on your own profile. To have your
                account and everything in it deleted, or to ask anything about this page,{" "}
                <a href={ISSUES} className="text-orange-800 underline">
                    open an issue on GitHub
                </a>{" "}
                with your username. Issues are public, so leave your email out. We&apos;ll check the
                account is yours before deleting it.
            </p>
            <p>
                You can also stop Google sign-in from your{" "}
                <a
                    href="https://myaccount.google.com/connections"
                    className="text-orange-800 underline"
                >
                    Google account&apos;s connections
                </a>
                .
            </p>
        </Section>
    </div>
);

export default Privacy;
