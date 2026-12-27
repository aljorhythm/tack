import Link from "next/link";
import { useState } from "react";
import api from "../lib/client/api";
import { errorMessage } from "../lib/shared/error-message";
import { tagName } from "../lib/tacks/tags";
import { EditIcon } from "./tack-item";

type Props = {
    tag: string;
    count: number;
    username: string;
    // your other tags: renaming to one of them merges the two
    otherTags: Set<string>;
    onRenamed: () => void;
};

// One of your tags on /explore: a link to your tacks with it, and a rename (or merge) in place.
export default function TagTile({ tag, count, username, otherTags, onRenamed }: Props) {
    const [editing, setEditing] = useState(false);
    const [typed, setTyped] = useState(tag);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const name = tagName(typed);
    const merges = name !== null && otherTags.has(name);
    const hint =
        error ??
        (name === null && typed.trim() !== "" ? "A tag is one word, without spaces" : null);

    function cancel() {
        setEditing(false);
        setTyped(tag);
        setError(null);
    }

    async function save() {
        if (name === null || name === tag) {
            return;
        }
        setSaving(true);
        try {
            await api.renameMyTag(tag, typed);
            setEditing(false);
            onRenamed();
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    }

    if (editing) {
        return (
            <li className="min-w-0">
                <form
                    className="rounded border border-orange-300 bg-white p-1.5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void save();
                    }}
                    onKeyDown={(event) => event.key === "Escape" && cancel()}
                >
                    <div className="flex items-center gap-1.5">
                        <input
                            aria-label={`New name for ${tag}`}
                            value={typed}
                            autoFocus
                            onFocus={(event) => event.currentTarget.select()}
                            onChange={(event) => {
                                setTyped(event.target.value);
                                setError(null);
                            }}
                            className="h-7 min-w-0 flex-1 rounded border border-zinc-300 px-2 font-mono text-[13px] text-zinc-800 focus:border-orange-500 focus:outline-none"
                        />
                        <button
                            type="submit"
                            disabled={name === null || name === tag || saving}
                            className="h-7 shrink-0 rounded bg-zinc-900 px-2 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-40"
                        >
                            {merges ? `Merge into ${name}` : "Rename"}
                        </button>
                        <button
                            type="button"
                            onClick={cancel}
                            className="h-7 shrink-0 rounded px-2 text-xs text-zinc-500 hover:bg-zinc-100"
                        >
                            Cancel
                        </button>
                    </div>
                    {hint ? (
                        <p className="px-0.5 pt-1 text-xs text-red-700">{hint}</p>
                    ) : merges ? (
                        <p className="px-0.5 pt-1 text-xs text-zinc-500">
                            You have {name}: its tacks and these join as one tag
                        </p>
                    ) : null}
                </form>
            </li>
        );
    }

    return (
        <li className="flex min-w-0 items-center gap-1">
            <Link
                href={{ pathname: `/profile/${username}`, query: { query: tag } }}
                className="popular-tag flex h-9 min-w-0 flex-1 items-center justify-between gap-3 rounded border border-zinc-200 bg-white px-3 hover:border-orange-200 hover:bg-orange-50"
            >
                <span className="tag truncate font-mono text-[13px] text-zinc-800">{tag}</span>
                <span className="count shrink-0 font-mono text-xs tabular-nums text-zinc-400">
                    {count}
                </span>
            </Link>
            <button
                type="button"
                aria-label={`Rename ${tag}`}
                title={`Rename ${tag}, or merge it into another tag`}
                onClick={() => setEditing(true)}
                className="grid h-9 w-8 shrink-0 place-items-center rounded text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
            >
                <EditIcon />
            </button>
        </li>
    );
}
