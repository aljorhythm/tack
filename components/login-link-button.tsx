import { useState } from "react";
import { FaMobileAlt } from "react-icons/fa";
import api from "../lib/client/api";

type Made = { url: string; qr: string; minutes: number };

// "Log in on another device", on the settings page: makes a login link (and its QR code) when
// opened, for a phone or another browser. The link works once and expires in 10 minutes.
export default function LoginLinkButton() {
    const [isOpen, setOpen] = useState(false);
    const [made, setMade] = useState<Made | null>(null);
    const [failed, setFailed] = useState(false);
    const [copied, setCopied] = useState(false);

    async function open() {
        setOpen(true);
        setMade(null);
        setFailed(false);
        setCopied(false);
        const link = await api.createLoginLink();
        if (!link) {
            setFailed(true);
            return;
        }
        // loaded only here: most visits never need the QR library
        const QRCode = await import("qrcode");
        const qr = await QRCode.toDataURL(link.url, { margin: 1, width: 320 });
        const minutes = Math.round((new Date(link.expiresAt).getTime() - Date.now()) / 60_000);
        setMade({ url: link.url, qr, minutes });
    }

    async function copy(url: string) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
    }

    return (
        <div className="relative">
            <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => (isOpen ? setOpen(false) : void open())}
                className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded border border-zinc-200 bg-white px-3 text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
                <FaMobileAlt aria-hidden="true" />
                Make a link
            </button>
            {isOpen ? (
                <div
                    role="dialog"
                    aria-label="Log in on another device"
                    onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
                    className="absolute right-0 top-11 z-20 w-72 rounded-md border border-zinc-200 bg-white p-3 text-left shadow-lg"
                >
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-zinc-900">
                            Log in on another device
                        </h2>
                        <button
                            type="button"
                            aria-label="Close"
                            onClick={() => setOpen(false)}
                            className="grid h-7 w-7 place-items-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                        >
                            ×
                        </button>
                    </div>
                    {failed ? (
                        <p className="mt-2 text-sm text-zinc-500">
                            Couldn&apos;t make a link. Try again.
                        </p>
                    ) : made === null ? (
                        <p className="mt-2 text-sm text-zinc-500">Making a link…</p>
                    ) : (
                        <>
                            <p className="mt-1 text-xs text-zinc-500">
                                Scan it with your phone, or open the link in another browser.
                            </p>
                            {/* eslint-disable-next-line @next/next/no-img-element -- a data: url */}
                            <img
                                src={made.qr}
                                alt="QR code of the login link"
                                className="mx-auto mt-3 h-40 w-40"
                            />
                            <div className="mt-3 flex gap-1.5">
                                <input
                                    readOnly
                                    aria-label="Login link"
                                    value={made.url}
                                    onFocus={(event) => event.target.select()}
                                    className="h-8 min-w-0 flex-1 rounded-md border border-zinc-300 bg-zinc-50 px-2 font-mono text-[11px] text-zinc-700 focus:border-orange-500 focus:outline-none"
                                />
                                <button
                                    type="button"
                                    onClick={() => void copy(made.url)}
                                    className="h-8 shrink-0 rounded-md bg-orange-600 px-3 text-xs font-semibold text-zinc-950 hover:bg-orange-500"
                                >
                                    {copied ? "Copied" : "Copy link"}
                                </button>
                            </div>
                            <p className="mt-2 text-[11px] text-zinc-500">
                                It works once and expires in {made.minutes} minutes. Anyone with it
                                can log in as you, so only open it yourself.
                            </p>
                        </>
                    )}
                </div>
            ) : (
                <></>
            )}
        </div>
    );
}
