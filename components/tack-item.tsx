import classNames from "classnames";
import { useEffect, useRef, useState } from "react";
import type { Tack } from "../lib/tacks/tack";
import api from "../lib/client/api";
import PillTagsInput, { withPending } from "./pill-tags-input";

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
        return url.split("?")[0];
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

const iconButton =
    "grid h-8 w-8 place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500";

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

function MoreIcon() {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            aria-hidden="true"
            className="pointer-events-none"
        >
            <path d="M5 12h.01M12 12h.01M19 12h.01" />
        </svg>
    );
}

export default function TackItem({
    tack: tackArg,
    tagOnClick,
    canEdit = false,
    canReadText = false,
}: {
    tack: Tack;
    tagOnClick?: (tag: string) => void;
    // the viewer owns this tack: show the actions menu (edit tags, delete)
    canEdit?: boolean;
    // someone is signed in: reading a tack's text needs a login (/api/tack/[id]/text)
    canReadText?: boolean;
}) {
    const [tack, setTack] = useState<Tack>(tackArg);
    const [isViewing, setViewing] = useState(false);
    const [isViewingUrllToText, setViewingUrlToText] = useState(false);
    const [isEditing, setEditing] = useState(false);
    const [isMenuOpen, setMenuOpen] = useState(false);
    const [isDeleted, setIsDeleted] = useState(false);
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

    useEffect(() => {
        isEditing && editInput.current!.focus();
    }, [isEditing]);

    async function deleteTack() {
        setMenuOpen(false);
        setIsDeleted(true);
        await api.deleteMyTack(tack.id);
    }

    function startEdit() {
        setMenuOpen(false);
        setEditTags(tack.tags);
        setEditing(true);
    }

    async function save() {
        // a tag still being typed counts too
        const tags = withPending(editTags, editInput.current?.value ?? "");
        setEditing(false);
        await api.editMyTack(tack.id, tags.join(" "));
        const updatedTack = await api.getMyTack(tack.id);
        setTack(updatedTack);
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

    return isDeleted ? (
        <></>
    ) : (
        <div className="border-b border-zinc-100 py-2.5">
            <div className="flex items-start gap-3">
                <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,13rem)_6rem] sm:items-center">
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
                        <div className="edit-tags flex min-w-0 items-center gap-2 sm:col-span-2">
                            <div className="flex h-8 min-w-0 flex-1 items-center overflow-x-auto rounded-md border border-zinc-300 bg-white px-2 [scrollbar-width:none] focus-within:border-orange-500">
                                <PillTagsInput
                                    tone="light"
                                    value={editTags}
                                    onValueChange={setEditTags}
                                    placeholder="tags"
                                    label="Tags"
                                    inputRef={editInput}
                                    onInputKeyDown={(event) => {
                                        if (event.key === "Enter") {
                                            save();
                                        }
                                    }}
                                />
                            </div>
                            <button
                                className="h-8 rounded-md bg-orange-600 px-3 text-xs font-semibold text-zinc-950 hover:bg-orange-500"
                                onClick={save}
                            >
                                save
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
                                        className="tag h-[22px] rounded bg-orange-50 px-1.5 font-mono text-[11px] leading-[22px] text-orange-800 ring-1 ring-inset ring-orange-200 hover:bg-orange-100"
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

                <div className="relative flex shrink-0 items-center gap-0.5">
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
                            onClick={toggleSetViewingUrlToText}
                        >
                            <ReadIcon />
                        </button>
                    ) : (
                        <></>
                    )}
                    {canEdit ? (
                        <>
                            <button
                                type="button"
                                aria-label="More actions"
                                aria-expanded={isMenuOpen}
                                className={classNames(iconButton, {
                                    "bg-zinc-100 text-zinc-900": isMenuOpen,
                                })}
                                onClick={() => setMenuOpen(!isMenuOpen)}
                                onKeyDown={(event) => event.key === "Escape" && setMenuOpen(false)}
                            >
                                <MoreIcon />
                            </button>
                            {isMenuOpen ? (
                                <div className="absolute right-0 top-9 z-10 flex w-36 flex-col rounded-md border border-zinc-200 bg-white py-1 text-sm shadow-md">
                                    {isEditing ? (
                                        <></>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={startEdit}
                                            className="px-3 py-2 text-left text-zinc-800 hover:bg-zinc-100"
                                        >
                                            edit tags
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={deleteTack}
                                        className="px-3 py-2 text-left text-red-700 hover:bg-red-50"
                                    >
                                        delete
                                    </button>
                                </div>
                            ) : (
                                <></>
                            )}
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
