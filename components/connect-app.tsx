import { useState } from "react";
import api from "../lib/client/api";
import type { Scope } from "../lib/identity/api-key";
import { SCOPE_LABELS } from "../lib/identity/api-key";
import { errorMessage } from "../lib/shared/error-message";

export type ConnectAppProps = {
    app: string; // what it calls itself: anyone can say they're Claude
    place: string;
    scopes: Scope[];
    username: string;
    request: Record<string, string>; // what the app asked, sent back with the answer
};

// Whether an app may use tack as you. It says where you go back to, which tack checked; the app's
// name is only what the app says.
export default function ConnectApp({ app, place, scopes, username, request }: ConnectAppProps) {
    const [refused, setRefused] = useState("");

    async function answer(allow: boolean) {
        try {
            setRefused("");
            window.location.assign(await api.answerApp(request, allow));
        } catch (e) {
            setRefused(errorMessage(e));
        }
    }

    return (
        <div className="mx-auto w-full min-w-0 max-w-sm px-4 py-10">
            <h1 className="text-lg font-semibold text-zinc-900 [overflow-wrap:anywhere]">
                Connect {app} to tagpin
            </h1>
            <p className="mt-2 text-sm text-zinc-700">
                It calls itself {app}, and will be able to do this as{" "}
                <b className="font-semibold">@{username}</b>:
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-900">
                {scopes.map((scope) => (
                    <li key={scope}>{SCOPE_LABELS[scope]}</li>
                ))}
            </ul>
            <p className="mt-3 text-sm text-zinc-500">
                It can&apos;t delete pins or change your account. You go back to{" "}
                <b className="font-semibold text-zinc-700">{place}</b>. Connect only if you started
                this there. You can disconnect it in settings.
            </p>
            {refused && (
                <p role="alert" className="mt-3 text-sm text-red-700">
                    {refused}
                </p>
            )}
            <div className="mt-5 flex gap-2">
                <button
                    type="button"
                    onClick={() => void answer(true)}
                    className="h-10 flex-1 rounded-md bg-orange-600 px-4 text-sm font-semibold text-zinc-950 hover:bg-orange-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
                >
                    Connect
                </button>
                <button
                    type="button"
                    onClick={() => void answer(false)}
                    className="h-10 flex-1 rounded-md border border-zinc-300 bg-white px-4 text-sm text-zinc-700 hover:bg-zinc-100"
                >
                    Cancel
                </button>
            </div>
        </div>
    );
}
