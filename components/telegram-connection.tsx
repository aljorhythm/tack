import { useState } from "react";
import { FaTelegramPlane } from "react-icons/fa";
import api from "../lib/client/api";
import { errorMessage } from "../lib/shared/error-message";

const button =
    "inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded border border-zinc-200 bg-white px-3 text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500";

// Telegram, on the settings page: connect yours to the bot, or disconnect it. `name`: what the
// connected one is called, null when there's none.
export default function TelegramConnection({ name: initial }: { name: string | null }) {
    const [name, setName] = useState(initial);
    const [refused, setRefused] = useState<string | null>(null);

    async function attempt(action: () => Promise<void>) {
        setRefused(null);
        try {
            await action();
        } catch (e) {
            setRefused(errorMessage(e));
        }
    }
    const connect = () => attempt(async () => window.location.assign(await api.telegramLink()));
    const disconnect = () =>
        attempt(async () => {
            await api.disconnectTelegram();
            setName(null);
        });

    return (
        <section className="border-b border-zinc-200 py-3">
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-sm font-medium text-zinc-900">Pin from Telegram</h2>
                    <p className="truncate text-xs text-zinc-500">
                        {name ? `Connected as ${name}` : "Send the bot a link, and it's pinned"}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => void (name ? disconnect() : connect())}
                    className={button}
                >
                    <FaTelegramPlane aria-hidden="true" />
                    {name ? "Disconnect" : "Connect Telegram"}
                </button>
            </div>
            {refused && (
                <p role="alert" className="mt-2 text-sm text-red-700">
                    {refused}
                </p>
            )}
        </section>
    );
}
