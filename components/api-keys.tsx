import { useState } from "react";
import type { FormEvent } from "react";
import { FaKey } from "react-icons/fa";
import api from "../lib/client/api";
import type { ApiKey, Scope } from "../lib/identity/api-key";
import { SCOPES } from "../lib/identity/api-key";
import { errorMessage } from "../lib/shared/error-message";

// What each scope lets a key do, as the checkboxes say it.
const SCOPE_LABELS: Record<Scope, string> = {
    "tacks:read": "Read tacks and tags",
    "tacks:write": "Add and change tacks",
    "tacks:delete": "Delete tacks",
    "keys:read": "List keys",
    "keys:write": "Make keys, with its own scopes at most",
    "keys:delete": "Revoke keys",
};

const day = (iso: string) => iso.slice(0, 10);

// "API keys", on the settings page: make a key for a script or an agent with the scopes it needs,
// see it once, and revoke the ones you don't use.
export default function ApiKeys({ keys: initial }: { keys: ApiKey[] }) {
    const [keys, setKeys] = useState(initial);
    const [name, setName] = useState("");
    const [scopes, setScopes] = useState<Scope[]>(["tacks:read"]);
    const [made, setMade] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [refused, setRefused] = useState<string | null>(null);

    function toggle(scope: Scope) {
        setScopes(
            scopes.includes(scope)
                ? scopes.filter((s) => s !== scope)
                : SCOPES.filter((s) => s === scope || scopes.includes(s)),
        );
    }

    async function make(event: FormEvent) {
        event.preventDefault();
        setRefused(null);
        try {
            const { key, ...listed } = await api.createApiKey(name, scopes);
            setKeys([...keys, listed]);
            setMade(key);
            setCopied(false);
            setName("");
        } catch (e) {
            setRefused(errorMessage(e));
        }
    }

    async function revoke(key: ApiKey) {
        if (!window.confirm(`Revoke ${key.name}? Anything using it stops working at once.`)) {
            return;
        }
        setRefused(null);
        try {
            await api.revokeApiKey(key.id);
            setKeys(keys.filter(({ id }) => id !== key.id));
        } catch (e) {
            setRefused(errorMessage(e));
        }
    }

    async function copy(key: string) {
        await navigator.clipboard.writeText(key);
        setCopied(true);
    }

    return (
        <section className="api-keys border-b border-zinc-200 py-3">
            <h2 className="text-sm font-medium text-zinc-900">API keys</h2>
            <p className="text-xs text-zinc-500">
                For a script or an agent: send one as the token. Give each only the scopes it needs;
                it works until you revoke it.
            </p>

            {keys.length ? (
                <ul className="mt-3 divide-y divide-zinc-100 rounded border border-zinc-200">
                    {keys.map((key) => (
                        <li key={key.id} className="flex items-center justify-between gap-3 p-2">
                            <div className="min-w-0">
                                <p className="truncate text-sm text-zinc-900">
                                    {key.name}{" "}
                                    <span className="font-mono text-xs text-zinc-500">
                                        {key.start}…
                                    </span>
                                </p>
                                <p className="font-mono text-[11px] text-zinc-600">
                                    {key.scopes.join(" ")}
                                </p>
                                <p className="text-[11px] text-zinc-500">
                                    made {day(key.createdAt)},{" "}
                                    {key.lastUsedAt
                                        ? `last used ${day(key.lastUsedAt)}`
                                        : "never used"}
                                </p>
                            </div>
                            <button
                                type="button"
                                aria-label={`Revoke ${key.name}`}
                                onClick={() => revoke(key)}
                                className="h-8 shrink-0 rounded border border-zinc-200 px-3 text-xs text-zinc-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                            >
                                Revoke
                            </button>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="mt-3 text-xs text-zinc-500">No keys yet.</p>
            )}

            {made ? (
                <div className="mt-3 rounded border border-orange-300 bg-orange-50 p-2">
                    <p className="text-xs text-zinc-800">
                        Your new key. Copy it now: it won&apos;t be shown again.
                    </p>
                    <div className="mt-2 flex gap-1.5">
                        <input
                            readOnly
                            aria-label="New API key"
                            value={made}
                            onFocus={(event) => event.target.select()}
                            className="h-8 min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-2 font-mono text-[11px] text-zinc-700 focus:border-orange-500 focus:outline-none"
                        />
                        <button
                            type="button"
                            onClick={() => copy(made)}
                            className="h-8 shrink-0 rounded-md bg-orange-600 px-3 text-xs font-semibold text-zinc-950 hover:bg-orange-500"
                        >
                            {copied ? "Copied" : "Copy key"}
                        </button>
                        <button
                            type="button"
                            onClick={() => setMade(null)}
                            className="h-8 shrink-0 rounded-md border border-zinc-300 bg-white px-3 text-xs text-zinc-700 hover:bg-zinc-100"
                        >
                            Done
                        </button>
                    </div>
                </div>
            ) : (
                <></>
            )}

            <form onSubmit={make} className="mt-3 space-y-2">
                <input
                    aria-label="Key name"
                    placeholder="Name it, e.g. my script"
                    value={name}
                    maxLength={100}
                    onChange={(event) => setName(event.target.value)}
                    className="h-9 w-full rounded border border-zinc-300 px-2 text-sm focus:border-orange-500 focus:outline-none"
                />
                <fieldset className="grid gap-1 sm:grid-cols-2">
                    <legend className="mb-1 text-xs text-zinc-500">What it may do</legend>
                    {SCOPES.map((scope) => (
                        <label key={scope} className="flex items-center gap-2 text-xs">
                            <input
                                type="checkbox"
                                checked={scopes.includes(scope)}
                                onChange={() => toggle(scope)}
                            />
                            <span className="text-zinc-800">{SCOPE_LABELS[scope]}</span>
                            <code className="text-[11px] text-zinc-500">{scope}</code>
                        </label>
                    ))}
                </fieldset>
                {refused ? (
                    <p role="alert" className="text-xs text-red-700">
                        {refused}
                    </p>
                ) : (
                    <></>
                )}
                <button
                    type="submit"
                    disabled={!name.trim() || !scopes.length}
                    className="inline-flex h-9 items-center gap-2 rounded border border-zinc-200 bg-white px-3 text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <FaKey aria-hidden="true" />
                    Make a key
                </button>
            </form>
        </section>
    );
}
