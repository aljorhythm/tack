import type { GetServerSidePropsResult } from "next";
import type { ChangeEvent, ReactNode } from "react";
import Head from "next/head";
import Link from "next/link";
import { FaBook, FaDownload, FaLock, FaTags, FaUpload } from "react-icons/fa";
import { isAdmin } from "../lib/app/admin";
import { findUserById } from "../lib/app/user";
import NotLoggedInUserClass from "../lib/app/visitor";
import useSessionUser from "../lib/client/useSessionUser";
import LoginLinkButton from "../components/login-link-button";
import ApiKeys from "../components/api-keys";
import TelegramConnection from "../components/telegram-connection";
import type { ApiKey } from "../lib/identity/api-key";
import { listApiKeys } from "../lib/identity/api-key-repository";
import { webhookSecret } from "../lib/identity/telegram-webhook";
import { telegramNameOf } from "../lib/identity/telegram-repository";
import { useToast } from "../components/toast";
import api from "../lib/client/api";
import { errorMessage } from "../lib/shared/error-message";
import type { TackServerSidePropsContext } from "../lib/web/request";
import { getTackServerSideProps } from "../lib/web/request";

type Props = {
    username: string;
    keys: ApiKey[];
    admin: boolean;
    // whose Telegram is connected; null where the bot is off
    telegram: { name: string | null } | null;
};

// Your name in the header opens this: what you do now and then with your account.
export default function Settings({ username, keys, admin, telegram }: Props) {
    const [, , , , logout] = useSessionUser();
    const [toast] = useToast();

    // a file from Download, into this account: tacks you already have are skipped
    async function importFile(event: ChangeEvent<HTMLInputElement>) {
        const input = event.target;
        const file = input.files?.[0];
        if (!file) {
            return;
        }
        try {
            const { imported, skipped } = await api.importTacks(JSON.parse(await file.text()));
            toast(
                `imported ${imported} pins` + (skipped ? `, ${skipped} already there` : ""),
                3000,
            );
        } catch (e) {
            toast(`import failed: ${errorMessage(e)}`, 5000);
        } finally {
            input.value = "";
        }
    }

    return (
        <div className="mx-auto w-full min-w-0 max-w-3xl px-4">
            <Head>
                <title>Settings · tagpin</title>
            </Head>
            <header className="border-b border-zinc-200 pb-3">
                <h1 className="text-lg font-semibold text-zinc-900">Settings</h1>
                <p className="truncate text-xs text-zinc-500">@{username}</p>
            </header>
            <Row title="Your tags" about="All of them with their counts; rename or merge them">
                <Link href="/explore" className={button}>
                    <FaTags aria-hidden="true" />
                    Your tags
                </Link>
            </Row>
            <Row title="Download your pins" about="All of them, as one file you can import again">
                <a className={`export-tacks ${button}`} href="/api/user/export" download>
                    <FaDownload aria-hidden="true" />
                    Download
                </a>
            </Row>
            <Row
                title="Import pins"
                about="From a downloaded file; pins you have already are skipped"
            >
                <label className={`import-tacks ${button} cursor-pointer`}>
                    <FaUpload aria-hidden="true" />
                    Import a file
                    <input
                        type="file"
                        accept="application/json,.json"
                        className="hidden"
                        onChange={(event) => void importFile(event)}
                    />
                </label>
            </Row>
            <Row
                title="Use tagpin from scripts and agents"
                about="The API and how to call it, with examples"
            >
                <Link href="/docs" className={button}>
                    <FaBook aria-hidden="true" />
                    Docs
                </Link>
            </Row>
            {telegram && <TelegramConnection name={telegram.name} />}
            <ApiKeys keys={keys} />
            <Row
                title="Log in on another device"
                about="A link and QR code for a phone or another browser, that work once"
            >
                <LoginLinkButton />
            </Row>
            {admin && (
                <Row title="Run tagpin" about="Only you see this: how many people use it">
                    <Link href="/admin" className={button}>
                        <FaLock aria-hidden="true" />
                        Admin
                    </Link>
                </Row>
            )}
            <Row title="Log out" about="Of tagpin, in this browser">
                <button type="button" onClick={() => void logout()} className={button}>
                    Log out
                </button>
            </Row>
        </div>
    );
}

const button =
    "inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded border border-zinc-200 bg-white px-3 text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900";

// one thing you can do: what it is, a line about it, and its control
function Row({ title, about, children }: { title: string; about: string; children: ReactNode }) {
    return (
        <section className="flex items-center justify-between gap-3 border-b border-zinc-200 py-3">
            <div className="min-w-0">
                <h2 className="text-sm font-medium text-zinc-900">{title}</h2>
                <p className="text-xs text-zinc-500">{about}</p>
            </div>
            {children}
        </section>
    );
}

export const getServerSideProps = getTackServerSideProps(
    async (context: TackServerSidePropsContext): Promise<GetServerSidePropsResult<Props>> => {
        const user = context.user?.toObject();
        if (!user?.username) {
            return { redirect: { destination: "/login", permanent: false } };
        }
        const [keys, admin, telegram] = await Promise.all([
            listApiKeys(user.id),
            isAdmin(context.user),
            webhookSecret() ? telegramNameOf(user.id).then((name) => ({ name })) : null,
        ]);
        return { props: { username: user.username, keys, admin, telegram } };
    },
    findUserById,
    NotLoggedInUserClass,
);
