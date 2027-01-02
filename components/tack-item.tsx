import classNames from "classnames";
import { useEffect, useRef, useState } from "react";
import type { Tack } from "../lib/tacks/tack";
import { ARCHIVE_VERSION } from "../lib/tacks/archive";
import api from "../lib/client/api";
import PillTagsInput, { withPending } from "./pill-tags-input";
import { typedIn } from "./typed-in";
import { useToast } from "./toast";
import { errorMessage } from "../lib/shared/error-message";

// "28 Nov 2026" for the row, plus the exact time for the tooltip. Day-first and unambiguous.
export function formatTackDate(
    date: Date | string,
    timeZone?: string,
): { date: string; full: string } {
    const d = new Date(date);
    const day = d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone,
    });
    const time = d.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone,
    });
    return { date: day, full: `${day}, ${time}` };
}

function presentUrl(url: string): string {
    try {
        new URL(url);
        return url.replace(/\?.*$/s, "");
    } catch {
        return url;
    }
}

function hostOf(url: string): string {
    try {
        return new URL(url).host;
    } catch {
        return url;
    }
}

function CloseIcon() {
    return (
        <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            aria-hidden="true"
            className="pointer-events-none"
        >
            <path d="M6 6l12 12M18 6L6 18" />
        </svg>
    );
}

// A panel under a row (preview, text): a header with the site, open in new tab and close.
function Panel({
    label,
    url,
    onClose,
    children,
}: {
    label: string;
    url: string;
    onClose: () => void;
    children: React.ReactNode;
}) {
    return (
        <section
            aria-label={label}
            className="mt-2 overflow-hidden rounded-md border border-zinc-200 bg-white"
        >
            <div className="flex h-8 items-center gap-3 border-b border-zinc-100 bg-zinc-50 pl-3 pr-1 text-xs">
                <span className="font-semibold text-zinc-700">{label}</span>
                <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-zinc-500">
                    {hostOf(url)}
                </span>
                <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 text-orange-800 hover:underline"
                >
                    Open in new tab
                </a>
                <button
                    type="button"
                    aria-label={`Close ${label.toLowerCase()}`}
                    onClick={onClose}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900"
                >
                    <CloseIcon />
                </button>
            </div>
            {children}
        </section>
    );
}

const iconButtonBase =
    "grid h-8 w-8 place-items-center rounded-md text-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500";
const iconButton = `${iconButtonBase} hover:bg-zinc-100 hover:text-zinc-900`;
const deleteButton = `${iconButtonBase} hover:bg-red-50 hover:text-red-700`;

function PreviewIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="pointer-events-none"
        >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
        </svg>
    );
}

function ReadIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="pointer-events-none"
        >
            <path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z" />
        </svg>
    );
}

export function EditIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="pointer-events-none"
        >
            <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" />
            <path d="M13.5 6.5l4 4" />
        </svg>
    );
}

function DeleteIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="pointer-events-none"
        >
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
        </svg>
    );
}

// null: not deleted
type Deletion = "deleting" | "deleted" | "restoring" | null;

// What's left of a deleted tack: the way back. It has no time limit; it goes with the page.
function DeletedRow({
    name,
    deletion,
    onUndo,
}: {
    name: string;
    deletion: Deletion;
    onUndo: () => void;
}) {
    return (
        <div className="flex min-h-14 items-center justify-between gap-3 border-b border-zinc-100 py-2.5 text-sm text-zinc-500">
            <p className="min-w-0 truncate">
                {deletion === "deleting" ? "Deleting" : "Deleted"} {name}
            </p>
            {deletion === "deleting" ? null : (
                <button
                    type="button"
                    // the bin that was pressed is gone: the keyboard goes on from here
                    autoFocus
                    aria-label={`Undo deleting ${name}`}
                    disabled={deletion === "restoring"}
                    onClick={onUndo}
                    className="h-8 shrink-0 rounded-md border border-zinc-200 bg-white px-3 text-xs text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:opacity-50"
                >
                    Undo
                </button>
            )}
        </div>
    );
}

export default function TackItem({
    tack: tackArg,
    tagOnClick,
    canEdit = false,
    canReadText = false,
    onDelete,
    onRestore,
}: {
    tack: Tack;
    tagOnClick?: ((tag: string) => void) | undefined;
    // the viewer owns this tack: show edit tags and delete
    canEdit?: boolean;
    // someone is signed in: reading a tack's text needs a login (/api/tack/[id]/text)
    canReadText?: boolean;
    // it's deleted: its row stays, with an undo, until the page has its tacks again
    onDelete?: ((tack: Tack) => void) | undefined;
    // it was put back, as a new tack: the page has to get its tacks again to show it
    onRestore?: ((tack: Tack) => void) | undefined;
}) {
    const [toast] = useToast();
    const [tack, setTack] = useState<Tack>(tackArg);
    const [isViewing, setViewing] = useState(false);
    const [isViewingUrllToText, setViewingUrlToText] = useState(false);
    const [isEditing, setEditing] = useState(false);
    const [deletion, setDeletion] = useState<Deletion>(null);
    // undefined: not fetched yet; null: fetched, but no text could be read
    const [urlToText, setUrlToText] = useState<string | null | undefined>(undefined);
    const [isReading, setReading] = useState(false);
    const [editTags, setEditTags] = useState<string[]>(tack.tags);
    // the page refetched it (e.g. tacking its url again added tags): show the new one
    const [shownArg, setShownArg] = useState<Tack>(tackArg);
    if (tackArg !== shownArg) {
        setShownArg(tackArg);
        setTack(tackArg);
        setEditTags(tackArg.tags);
    }
    const editInput = useRef<HTMLInputElement | null>(null);

    const editButton = useRef<HTMLButtonElement | null>(null);
    const isCancelled = useRef(false);

    useEffect(() => {
        if (isEditing) {
            editInput.current?.focus();
        } else if (isCancelled.current) {
            // the field is gone: the keyboard goes on from the button that opened it
            isCancelled.current = false;
            editButton.current?.focus();
        }
    }, [isEditing]);

    async function deleteTack() {
        // gone at once; back if it couldn't be deleted
        setDeletion("deleting");
        try {
            await api.deleteMyTack(tack.id);
            setDeletion("deleted");
            onDelete?.(tack);
        } catch (e) {
            setDeletion(null);
            toast(`Couldn't delete it: ${errorMessage(e)}`, 5000);
        }
    }

    // Puts it back by importing it, which keeps its title, tags and date.
    async function undoDelete() {
        setDeletion("restoring");
        try {
            const { url, tags, title } = tack;
            const created_at = new Date(tack.created_at).toISOString();
            await api.importTacks({
                version: ARCHIVE_VERSION,
                tacks: [{ url, tags, title, created_at }],
            });
            onRestore?.(tack);
        } catch (e) {
            setDeletion("deleted");
            toast(`Couldn't undo it: ${errorMessage(e)}`, 5000);
        }
    }

    function startEdit() {
        setEditTags(tack.tags);
        setEditing(true);
    }

    async function save() {
        // a tag still being typed counts too
        const tags = withPending(editTags, typedIn(editInput));
        setEditing(false);
        try {
            await api.editMyTack(tack.id, tags.join(" "));
            setTack(await api.getMyTack(tack.id));
        } catch (e) {
            // back to editing, with what was typed
            setEditTags(tags);
            setEditing(true);
            toast(`Couldn't save the tags: ${errorMessage(e)}`, 5000);
        }
    }

    // startEdit sets the tags again, so what was typed is gone
    function cancelEdit() {
        isCancelled.current = true;
        setEditing(false);
    }

    async function toggleSetViewingUrlToText() {
        setViewingUrlToText(!isViewingUrllToText);

        if (urlToText !== undefined || isReading) {
            return;
        }

        setReading(true);
        try {
            const text = await api.getTackText(tack.id);
            setUrlToText(text?.trim() ? text.trim() : null);
        } catch {
            setUrlToText(null);
        }
        setReading(false);
    }

    const created = formatTackDate(tack.created_at);
    const url = presentUrl(tack.url);

    return deletion ? (
        <DeletedRow name={tack.title || url} deletion={deletion} onUndo={() => void undoDelete()} />
    ) : (
        <div className="border-b border-zinc-100 py-2.5">
            <div className="flex items-start gap-3">
                <div
                    className={classNames(
                        "grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-1.5 sm:items-center",
                        isEditing
                            ? "sm:grid-cols-2"
                            : "sm:grid-cols-[minmax(0,1fr)_minmax(0,13rem)_6rem]",
                    )}
                >
                    <div className="min-w-0">
                        <div className="title truncate text-sm font-medium text-zinc-900">
                            {tack.title}
                        </div>
                        <a
                            className="url block truncate font-mono text-[11px] text-zinc-500 hover:text-orange-800 hover:underline"
                            href={tack.url}
                            target="_blank"
                            rel="noreferrer"
                            title={url}
                        >
                            {url}
                        </a>
                    </div>

                    {isEditing ? (
                        <div className="edit-tags flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap">
                            <div className="flex h-8 min-w-0 flex-1 basis-full items-center overflow-x-auto sm:basis-0 rounded-md border border-zinc-300 bg-white px-2 [scrollbar-width:none] focus-within:border-orange-500">
                                <PillTagsInput
                                    tone="light"
                                    value={editTags}
                                    onValueChange={setEditTags}
                                    placeholder="tags"
                                    label="Tags"
                                    inputRef={editInput}
                                    onInputKeyDown={(event) => {
                                        if (event.key === "Enter") {
                                            void save();
                                        } else if (event.key === "Escape") {
                                            cancelEdit();
                                        }
                                    }}
                                />
                            </div>
                            <button
                                className="h-8 rounded-md bg-orange-600 px-3 text-xs font-semibold text-zinc-950 hover:bg-orange-500"
                                onClick={() => void save()}
                            >
                                save
                            </button>
                            <button
                                type="button"
                                className="h-8 rounded-md px-2 text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                                onClick={cancelEdit}
                            >
                                cancel
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="tags flex flex-wrap gap-1">
                                {[...tack.tags].sort().map((tag) => (
                                    <button
                                        type="button"
                                        key={tag}
                                        onClick={() => tagOnClick && tagOnClick(tag)}
                                        className="tag rounded bg-orange-50 px-1.5 py-0.5 text-left font-mono text-[11px] leading-[18px] [overflow-wrap:anywhere] text-orange-800 ring-1 ring-inset ring-orange-200 hover:bg-orange-100"
                                    >
                                        {tag}
                                    </button>
                                ))}
                            </div>
                            <time
                                className="created-at text-xs tabular-nums text-zinc-500"
                                dateTime={new Date(tack.created_at).toISOString()}
                                title={created.full}
                                suppressHydrationWarning
                            >
                                {created.date}
                            </time>
                        </>
                    )}
                </div>

                {/* out of the way while editing: the field needs the room */}
                <div
                    className={classNames("relative shrink-0 items-center gap-0.5", {
                        flex: !isEditing,
                        hidden: isEditing,
                    })}
                >
                    <button
                        type="button"
                        aria-label="Preview site"
                        aria-pressed={isViewing}
                        className={classNames(iconButton, {
                            "bg-zinc-100 text-zinc-900": isViewing,
                        })}
                        onClick={() => setViewing(!isViewing)}
                    >
                        <PreviewIcon />
                    </button>
                    {canReadText ? (
                        <button
                            type="button"
                            aria-label="Read text"
                            aria-pressed={isViewingUrllToText}
                            className={classNames(iconButton, {
                                "bg-zinc-100 text-zinc-900": isViewingUrllToText,
                            })}
                            onClick={() => void toggleSetViewingUrlToText()}
                        >
                            <ReadIcon />
                        </button>
                    ) : (
                        <></>
                    )}
                    {canEdit ? (
                        <>
                            <button
                                ref={editButton}
                                type="button"
                                aria-label="Edit tags"
                                title="Edit tags"
                                className={iconButton}
                                onClick={startEdit}
                            >
                                <EditIcon />
                            </button>
                            <button
                                type="button"
                                aria-label="Delete"
                                title="Delete"
                                className={deleteButton}
                                onClick={() => void deleteTack()}
                            >
                                <DeleteIcon />
                            </button>
                        </>
                    ) : (
                        <></>
                    )}
                </div>
            </div>

            {isViewing ? (
                <Panel label="Preview" url={tack.url} onClose={() => setViewing(false)}>
                    <iframe
                        className="h-80 w-full sm:h-[28rem]"
                        src={tack.url}
                        title={`Preview of ${hostOf(tack.url)}`}
                        // the site can run, but not navigate tack's own tab
                        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                        referrerPolicy="no-referrer"
                    />
                    <p className="border-t border-zinc-100 px-3 py-1.5 text-[11px] text-zinc-500">
                        Blank? Some sites don&apos;t allow previews: open it in a new tab.
                    </p>
                </Panel>
            ) : (
                <></>
            )}

            {isViewingUrllToText ? (
                <Panel label="Text" url={tack.url} onClose={() => setViewingUrlToText(false)}>
                    <div className="max-h-[28rem] overflow-auto px-4 py-3">
                        {urlToText === undefined ? (
                            <p className="text-sm text-zinc-500">Reading the page…</p>
                        ) : urlToText === null ? (
                            <p className="text-sm text-zinc-500">
                                No text could be read from this page.
                            </p>
                        ) : (
                            <div className="url-to-text max-w-prose whitespace-pre-line text-sm leading-relaxed text-zinc-700">
                                {urlToText}
                            </div>
                        )}
                    </div>
                </Panel>
            ) : (
                <></>
            )}
        </div>
    );
}
