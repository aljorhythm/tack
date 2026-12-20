import Link from "next/link";
import { useEffect } from "react";
import { buildVersion, describeVersion } from "./app-version";
import { Command } from "./command";
import Navbar from "./navbar";
import { GlobalToast } from "./toast";

function Footer() {
    const { sha, href, builtAgo, builtAt } = describeVersion(buildVersion, new Date());
    return (
        <footer className="px-4 pt-8 pb-6 text-center font-mono text-[11px] text-zinc-500">
            <span className="app-version">
                {href ? (
                    <a
                        href={href}
                        title="View this commit on GitHub"
                        className="hover:text-zinc-800 hover:underline"
                    >
                        {sha}
                    </a>
                ) : (
                    <span>{sha}</span>
                )}
                {sha && builtAgo ? " · " : ""}
                {builtAt && builtAgo ? (
                    // relative and local times differ between server and browser
                    <time
                        dateTime={builtAt}
                        title={new Date(builtAt).toLocaleString()}
                        suppressHydrationWarning
                    >
                        built {builtAgo}
                    </time>
                ) : null}
            </span>{" "}
            ·{" "}
            <Link href="/docs" className="hover:text-zinc-800 hover:underline">
                docs
            </Link>{" "}
            ·{" "}
            <Link href="/privacy" className="hover:text-zinc-800 hover:underline">
                privacy
            </Link>
        </footer>
    );
}

export default function Layout({ children }: { children: React.ReactNode }) {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.ctrlKey && event.key === "a") {
                document.dispatchEvent(
                    new CustomEvent("tack_command", {
                        detail: { command: Command.focus_nav_add },
                    }),
                );
                event.preventDefault();
                return false;
            }
        };

        window.addEventListener("keydown", onKeyDown);

        return () => {
            window.removeEventListener("keydown", onKeyDown);
        };
    }, []);
    return (
        <div className="space-y-4">
            <Navbar />
            <GlobalToast />
            <main className="grid w-full">{children}</main>
            <Footer />
        </div>
    );
}
