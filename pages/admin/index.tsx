import Head from "next/head";
import Link from "next/link";
import { FaChartBar } from "react-icons/fa";
import { adminPage } from "../../lib/app/admin";
import { findUserById } from "../../lib/app/user";
import NotLoggedInUserClass from "../../lib/app/visitor";
import type { TackServerSidePropsContext } from "../../lib/web/request";
import { getTackServerSideProps } from "../../lib/web/request";

// What tack's admin can look at, a page each.
export default function Admin() {
    return (
        <div className="mx-auto w-full min-w-0 max-w-3xl px-4">
            <Head>
                <title>Admin · tagpin</title>
            </Head>
            <header className="border-b border-zinc-200 pb-3">
                <h1 className="text-lg font-semibold text-zinc-900">Admin</h1>
                <p className="text-xs text-zinc-500">Only you can open these pages</p>
            </header>
            <section className="flex items-center justify-between gap-3 border-b border-zinc-200 py-3">
                <div className="min-w-0">
                    <h2 className="text-sm font-medium text-zinc-900">
                        How many people use tagpin
                    </h2>
                    <p className="text-xs text-zinc-500">New and active accounts, as counts</p>
                </div>
                <Link
                    href="/admin/analytics"
                    className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded border border-zinc-200 bg-white px-3 text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
                >
                    <FaChartBar aria-hidden="true" />
                    Analytics
                </Link>
            </section>
        </div>
    );
}

export const getServerSideProps = getTackServerSideProps(
    async (context: TackServerSidePropsContext) => await adminPage(context.user, async () => ({})),
    findUserById,
    NotLoggedInUserClass,
);
