import Head from "next/head";
import Link from "next/link";
import { countAccounts, signUpsSince } from "../../lib/accounts/account-repository";
import { adminPage } from "../../lib/app/admin";
import type { Analytics } from "../../lib/app/analytics";
import { analytics, firstDayOf, MONTH } from "../../lib/app/analytics";
import { findUserById } from "../../lib/app/user";
import NotLoggedInUserClass from "../../lib/app/visitor";
import { savesSince } from "../../lib/tacks/tack-repository";
import type { TackServerSidePropsContext } from "../../lib/web/request";
import { getTackServerSideProps } from "../../lib/web/request";

export default function AnalyticsPage({ accounts, newAccounts, active, days }: Analytics) {
    return (
        <div className="mx-auto w-full min-w-0 max-w-3xl px-4">
            <Head>
                <title>Analytics · tagpin</title>
            </Head>
            <header className="border-b border-zinc-200 pb-3">
                <h1 className="text-lg font-semibold text-zinc-900">Analytics</h1>
                <p className="text-xs text-zinc-500">
                    <Link href="/admin" className="text-orange-800 hover:underline">
                        Admin
                    </Link>{" "}
                    · every account counts, yours too; active means it saved a pin; days are in UTC
                </p>
            </header>
            <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                <Count name="Accounts" count={accounts} className="col-span-2 sm:col-span-1" />
                <Count name="New, 7 days" count={newAccounts.week} />
                <Count name="New, 30 days" count={newAccounts.month} />
                <Count name="Active, 7 days" count={active.week} />
                <Count name="Active, 30 days" count={active.month} />
            </dl>
            <table className="mt-6 w-full text-sm">
                <caption className="pb-2 text-left text-sm font-medium text-zinc-900">
                    The last 14 days
                </caption>
                <thead>
                    <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                        <th scope="col" className="py-2 text-left font-medium">
                            Day
                        </th>
                        <th scope="col" className="py-2 text-right font-medium">
                            New accounts
                        </th>
                        <th scope="col" className="py-2 text-right font-medium">
                            Active accounts
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {days.map(({ day, newAccounts, active }) => (
                        <tr key={day} className="border-b border-zinc-100">
                            <th
                                scope="row"
                                className="py-1.5 text-left font-mono text-[13px] font-normal text-zinc-700"
                            >
                                {day}
                            </th>
                            <DayCount count={newAccounts} />
                            <DayCount count={active} />
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function Count({
    name,
    count,
    className = "",
}: {
    name: string;
    count: number;
    className?: string;
}) {
    return (
        <div className={`rounded border border-zinc-200 bg-white px-3 py-2 ${className}`}>
            <dt className="text-xs text-zinc-500">{name}</dt>
            <dd className="text-2xl font-semibold text-zinc-900">{count.toLocaleString("en")}</dd>
        </div>
    );
}

// a day with none is quieter, so the others stand out
function DayCount({ count }: { count: number }) {
    return (
        <td
            className={`py-1.5 text-right font-mono text-[13px] tabular-nums ${
                count > 0 ? "text-zinc-900" : "text-zinc-500"
            }`}
        >
            {count}
        </td>
    );
}

async function readAnalytics(): Promise<Analytics> {
    const now = new Date();
    const since = firstDayOf(MONTH, now);
    const [accounts, signUps, saves] = await Promise.all([
        countAccounts(),
        signUpsSince(since),
        savesSince(since),
    ]);
    return analytics({ accounts, signUps, saves }, now);
}

export const getServerSideProps = getTackServerSideProps(
    async (context: TackServerSidePropsContext) => await adminPage(context.user, readAnalytics),
    findUserById,
    NotLoggedInUserClass,
);
