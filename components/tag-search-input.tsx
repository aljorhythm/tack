import classNames from "classnames";
import type { KeyboardEvent, RefObject } from "react";
import { useRef, useState } from "react";
import { FaSearch } from "react-icons/fa";
import type { PopularTag } from "../lib/tacks/tack";
import type { AddAs, TagSearch } from "../lib/tacks/tag-boxes";
import {
    addTag,
    allTags,
    excludeTag,
    includeTag,
    isEmptySearch,
    joinBoxes,
    removeTag,
    splitBox,
} from "../lib/tacks/tag-boxes";
import {
    isMarkedTerm,
    savedOf,
    savedTerm,
    siteOf,
    siteTerm,
    UNTAGGED,
    wordTerm,
} from "../lib/tacks/tag-query";
import { sanitizeTag } from "../lib/tacks/tags";
import SearchSummary from "./search-summary";

// Search by tags and words without any syntax: each tag is a pill, and pills are joined by a small "and".
// Clicking an "and" makes it "or" and puts both sides in one box ("either of these"); clicking an
// "or" splits the box again. A pill's menu excludes it (without) or removes it. A new tag is "and",
// so a plain search works as it always has.

const MAX_SUGGESTIONS = 8;

const ADD_AS: Array<{ as: AddAs; label: string }> = [
    { as: "and", label: "+ and" },
    { as: "or", label: "+ or" },
    { as: "not", label: "+ not" },
];

// The user's tags not in the search yet that match what's typed: names starting with it first,
// then ones containing it; with nothing typed, the most used.
export function suggestTags(tags: PopularTag[], search: TagSearch, typed: string): PopularTag[] {
    const term = sanitizeTag(typed.trim());
    const chosen = allTags(search);
    const free = tags.filter(({ tag }) => !chosen.includes(tag));
    if (!term) {
        return free.slice(0, MAX_SUGGESTIONS);
    }
    const starts = free.filter(({ tag }) => tag.startsWith(term));
    const contains = free.filter(({ tag }) => !tag.startsWith(term) && tag.includes(term));
    return [...starts, ...contains].slice(0, MAX_SUGGESTIONS);
}

// Whether to offer tacks with no tags: under your tags when nothing's typed, else when it's the start
// of "untagged" (three letters or more: fewer could be anything).
function offersUntagged(tags: PopularTag[], search: TagSearch, typed: string): boolean {
    const start = typed.trim().toLowerCase();
    if (allTags(search).includes(UNTAGGED)) {
        return false;
    }
    return start === ""
        ? tags.length > 0
        : start.length > 2 && ["untagged", UNTAGGED].some((name) => name.startsWith(start));
}

const RECENT = [
    { when: "week", note: "in the last 7 days" },
    { when: "month", note: "in the last 30 days" },
];

// When a tack was saved, to offer: lately, under your tags when nothing's typed or when it's the start
// of "saved", "week" or "month"; and a date that's typed. Enter doesn't pick these: "week" may be the
// word you want.
function suggestSaved(tags: PopularTag[], search: TagSearch, typed: string) {
    const start = typed.trim().toLowerCase();
    const recent = RECENT.map(({ when, note }) => ({ tag: savedTerm(when), note, when })).filter(
        ({ tag, when }) =>
            start === ""
                ? tags.length > 0
                : start.length > 2 && [tag, when].some((name) => name.startsWith(start)),
    );
    const date = /\d/.test(start) ? savedOf(start) : null;
    return [...recent, ...(date ? [{ tag: savedTerm(date), note: "saved then" }] : [])]
        .filter(({ tag }) => !allTags(search).includes(tag))
        .map(({ tag, note }) => ({ tag, note }));
}

// What's typed, to search for anywhere in titles, urls and tags; null when it's already marked as a
// word or a tag (#), has several words, or is in the search.
function typedWord(search: TagSearch, typed: string): string | null {
    const word = typed.trim().toLowerCase();
    if (!word || /^#|["\s]/.test(word) || isMarkedTerm(word)) {
        return null;
    }
    const term = wordTerm(word);
    return allTags(search).includes(term) ? null : term;
}

// What's typed, as a site to search; null when it isn't a domain (or an address on one), or is in the
// search. The mark `site:` may be there already.
function typedSite(search: TagSearch, typed: string): string | null {
    const site = siteOf(typed.trim());
    if (!/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(site)) {
        return null;
    }
    const term = siteTerm(site);
    return allTags(search).includes(term) ? null : term;
}

// What a typed word means: the tag with exactly that name, or else the first suggestion (so `arch` +
// Enter finds architecture, not a tag named arch). None of your tags match, or they haven't loaded?
// Then it's the start of "untagged", or a word to find in titles, urls and tags.
export function resolveTyped(tags: PopularTag[], search: TagSearch, typed: string): string {
    const term = sanitizeTag(typed.trim());
    if (!term || term.includes(" ")) {
        return typed;
    }
    if (tags.some(({ tag }) => tag === term)) {
        return term;
    }
    const [suggested] = suggestTags(tags, search, term);
    if (suggested) {
        return suggested.tag;
    }
    return offersUntagged(tags, search, typed) ? UNTAGGED : typedWord(search, typed) ?? typed;
}

function CloseIcon() {
    return (
        <svg
            width="10"
            height="10"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            aria-hidden="true"
            className="pointer-events-none"
        >
            <path d="M6 6l12 12M18 6L6 18" />
        </svg>
    );
}

const connector =
    "connector h-6 shrink-0 rounded px-1 font-sans text-[11px] text-zinc-400 hover:bg-zinc-700 hover:text-zinc-100 focus:outline-none focus-visible:ring-1 focus-visible:ring-orange-500";

export default function TagSearchInput({
    value,
    onChange,
    tags,
    onSubmit,
    inputRef,
}: {
    value: TagSearch;
    onChange: (search: TagSearch) => void;
    // the user's tags with counts, to suggest from
    tags: PopularTag[];
    // Enter or the search button: searches what's chosen plus anything still typed
    onSubmit: (search: TagSearch) => void;
    inputRef?: RefObject<HTMLInputElement | null>;
}) {
    const [typed, setTyped] = useState("");
    const [isOpen, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const [menuTag, setMenuTag] = useState<string | null>(null);
    const [highlighted, setHighlighted] = useState<string | null>(null);
    const ownInput = useRef<HTMLInputElement | null>(null);
    const input = inputRef ?? ownInput;
    const root = useRef<HTMLDivElement | null>(null);
    const menuItems = useRef<Array<HTMLButtonElement | null>>([]);

    const site = typedSite(value, typed);
    const word = typedWord(value, typed);
    const suggestions: Array<{ tag: string; note: number | string }> = [
        ...suggestTags(tags, value, typed).map(({ tag, count }) => ({ tag, note: count })),
        ...(offersUntagged(tags, value, typed)
            ? [{ tag: UNTAGGED, note: "tacks with no tags" }]
            : []),
        ...suggestSaved(tags, value, typed),
        ...(site ? [{ tag: site, note: "tacks from this site" }] : []),
        ...(word ? [{ tag: word, note: "in titles, urls and tags" }] : []),
    ];

    function add(tag: string, as: AddAs) {
        onChange(addTag(value, tag, as));
        setTyped("");
        setActive(-1);
        setHighlighted(null);
        input.current?.focus();
    }

    function openMenu(tag: string) {
        setOpen(true);
        setHighlighted(null);
        setMenuTag(menuTag === tag ? null : tag);
        setTimeout(() => menuItems.current[0]?.focus());
    }

    function closeMenu() {
        setMenuTag(null);
        input.current?.focus();
    }

    function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        const key = event.key;
        if (key === "Enter") {
            event.preventDefault();
            if (active >= 0 && suggestions[active]) {
                add(suggestions[active].tag, "and");
                return;
            }
            const next = addTag(value, resolveTyped(tags, value, typed), "and");
            setTyped("");
            setOpen(false);
            onSubmit(next);
            return;
        }
        if (key === " " || key === ",") {
            event.preventDefault();
            if (typed.trim()) {
                add(resolveTyped(tags, value, typed), "and");
            }
            return;
        }
        if (key === "ArrowDown" || key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            setMenuTag(null);
            const step = key === "ArrowDown" ? 1 : -1;
            setActive((at) => Math.max(-1, Math.min(suggestions.length - 1, at + step)));
            return;
        }
        if (key === "Escape") {
            setOpen(false);
            setMenuTag(null);
            setActive(-1);
            return;
        }
        const chosen = allTags(value);
        if (key === "Backspace" && typed === "" && chosen.length > 0) {
            event.preventDefault();
            // the last pill on screen: the last without tag, else the last tag of the last box
            const last = value.without.length
                ? value.without[value.without.length - 1]
                : chosen[chosen.length - 1];
            if (highlighted === last) {
                onChange(removeTag(value, last));
                setHighlighted(null);
            } else {
                setHighlighted(last);
            }
        }
    }

    function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        const items = menuItems.current.filter((item) => item !== null);
        const at = items.findIndex((item) => item === document.activeElement);
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            items[(at + step + items.length) % items.length]?.focus();
        } else if (event.key === "Escape") {
            event.preventDefault();
            closeMenu();
        }
    }

    function pill(tag: string, excluded: boolean) {
        return (
            <span
                key={tag}
                data-excluded={excluded ? "" : undefined}
                data-highlighted={highlighted === tag ? "" : undefined}
                className={classNames(
                    "tag-pill inline-flex h-6 shrink-0 items-center rounded pl-2 font-mono text-xs",
                    excluded
                        ? "bg-zinc-800 text-zinc-400 line-through decoration-zinc-400"
                        : "bg-orange-950 text-orange-300",
                    { "!bg-orange-600 !text-zinc-950 ring-2 ring-orange-300": highlighted === tag },
                )}
            >
                <button
                    type="button"
                    className="tag-pill-name h-6 focus:outline-none focus-visible:underline"
                    aria-haspopup="menu"
                    aria-expanded={menuTag === tag}
                    aria-label={`${tag}${excluded ? " (without)" : ""}: options`}
                    onClick={() => openMenu(tag)}
                >
                    {tag}
                </button>
                <button
                    type="button"
                    aria-label={`Remove tag ${tag}`}
                    className="grid h-6 w-6 place-items-center rounded no-underline hover:text-orange-100"
                    onClick={() => {
                        onChange(removeTag(value, tag));
                        menuTag === tag && setMenuTag(null);
                        input.current?.focus();
                    }}
                >
                    <CloseIcon />
                </button>
            </span>
        );
    }

    const menuExcluded = menuTag !== null && value.without.includes(menuTag);
    const menuActions =
        menuTag === null
            ? []
            : [
                  menuExcluded
                      ? { label: "Include", do: () => includeTag(value, menuTag) }
                      : { label: "Exclude (without)", do: () => excludeTag(value, menuTag) },
                  { label: "Remove", do: () => removeTag(value, menuTag) },
              ];
    // a pill's menu needs a pill, so an empty search shows the panel only for suggestions
    const showPanel = isOpen && (!isEmptySearch(value) || suggestions.length > 0);

    return (
        <div
            ref={root}
            className="tag-search relative min-w-0 flex-1"
            // the panel opens when you click the field or type, not on focus alone: the navbar
            // focuses the field when a search page loads, and the panel would cover the page
            onBlur={(event) => {
                const next = event.relatedTarget;
                if (!(next instanceof Node && root.current?.contains(next))) {
                    setOpen(false);
                    setMenuTag(null);
                    setActive(-1);
                    setHighlighted(null);
                }
            }}
        >
            <div
                className="nav-input-box flex h-10 min-w-0 flex-1 flex-nowrap items-center gap-x-1 overflow-x-auto rounded-md bg-zinc-800 px-3 ring-1 ring-inset ring-zinc-700 [scrollbar-width:none] focus-within:ring-orange-500"
                onClick={(event) => event.target === event.currentTarget && input.current?.focus()}
            >
                <FaSearch className="mr-1 shrink-0 text-zinc-400" />
                {value.boxes.map((box, at) => [
                    at > 0 ? (
                        <button
                            key={`and-${at}`}
                            type="button"
                            className={connector}
                            aria-label={`Change and to or between ${value.boxes[at - 1].join(
                                " or ",
                            )} and ${box.join(" or ")}`}
                            title="Click for or: either side"
                            onClick={() => onChange(joinBoxes(value, at - 1))}
                        >
                            and
                        </button>
                    ) : null,
                    box.length === 1 ? (
                        pill(box[0], false)
                    ) : (
                        <span
                            key={`box-${box.join("|")}`}
                            className="either-box inline-flex h-7 shrink-0 items-center gap-x-0.5 rounded-md px-0.5 ring-1 ring-inset ring-orange-400/60"
                        >
                            {box.map((tag, before) => [
                                before > 0 ? (
                                    <button
                                        key={`or-${tag}`}
                                        type="button"
                                        className={classNames(connector, "text-orange-300")}
                                        aria-label={`Change or to and between ${
                                            box[before - 1]
                                        } and ${tag}`}
                                        title="Click for and: both"
                                        onClick={() => onChange(splitBox(value, at, before))}
                                    >
                                        or
                                    </button>
                                ) : null,
                                pill(tag, false),
                            ])}
                        </span>
                    ),
                ])}
                {value.without.map((tag) => [
                    <span key={`not-${tag}`} className="shrink-0 px-1 text-[11px] text-zinc-500">
                        {value.boxes.length ? "and not" : "not"}
                    </span>,
                    pill(tag, true),
                ])}
                <input
                    ref={input}
                    value={typed}
                    onChange={(event) => {
                        setTyped(event.target.value);
                        setActive(-1);
                        setHighlighted(null);
                        setMenuTag(null);
                        setOpen(true);
                    }}
                    onKeyDown={onInputKeyDown}
                    onClick={() => setOpen(true)}
                    type="text"
                    aria-label="Search tags or paste a url"
                    placeholder="Search tags or paste a url"
                    autoComplete="off"
                    autoCapitalize="none"
                    enterKeyHint="search"
                    className="h-7 min-w-[6rem] flex-1 border-none bg-transparent font-mono text-[13px] text-zinc-50 placeholder:text-zinc-500 focus:outline-none"
                />
            </div>

            {showPanel ? (
                <div className="search-panel absolute left-0 right-0 top-full z-30 mt-1 rounded-md border border-zinc-700 bg-zinc-900 text-sm text-zinc-200 shadow-lg">
                    {!isEmptySearch(value) ? (
                        <div className="border-b border-zinc-800 px-3 py-2 text-xs">
                            <SearchSummary search={value} tone="dark" />
                            <p className="mt-1 text-[11px] text-zinc-500">
                                Click an “and” between tags to make it “or”.
                            </p>
                        </div>
                    ) : null}

                    {menuTag !== null ? (
                        <div
                            role="menu"
                            aria-label={`Search for ${menuTag}`}
                            className="pill-menu p-1"
                            onKeyDown={onMenuKeyDown}
                        >
                            <div className="px-2 py-1 font-mono text-xs text-zinc-400">
                                {menuTag}
                            </div>
                            {menuActions.map((action, index) => (
                                <button
                                    key={action.label}
                                    ref={(el) => {
                                        menuItems.current[index] = el;
                                    }}
                                    type="button"
                                    role="menuitem"
                                    // Safari doesn't focus a clicked button: without this the
                                    // field's blur closes the menu before the click lands
                                    onMouseDown={(event) => event.preventDefault()}
                                    onClick={() => {
                                        onChange(action.do());
                                        closeMenu();
                                    }}
                                    className={classNames(
                                        "flex h-9 w-full items-center gap-2 rounded px-2 text-left hover:bg-zinc-800 focus:bg-zinc-800 focus:outline-none",
                                        action.label === "Remove" &&
                                            "text-zinc-400 hover:text-red-300",
                                    )}
                                >
                                    {action.label}
                                </button>
                            ))}
                        </div>
                    ) : suggestions.length > 0 ? (
                        <ul
                            aria-label="Suggested tags"
                            // eleven rows: eight tags, is:untagged and when saved, in sight without scrolling
                            className="suggestions max-h-[min(25.25rem,60vh)] overflow-y-auto p-1"
                        >
                            {suggestions.map(({ tag, note }, index) => (
                                <li
                                    key={tag}
                                    data-active={index === active ? "" : undefined}
                                    className={classNames(
                                        "suggestion flex h-9 items-center gap-1 rounded pl-2 pr-1",
                                        { "bg-zinc-800": index === active },
                                    )}
                                >
                                    <button
                                        type="button"
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => add(tag, "and")}
                                        className="flex min-w-0 flex-1 items-center gap-2 text-left focus:outline-none"
                                    >
                                        <span className="suggestion-tag truncate font-mono text-[13px]">
                                            {tag}
                                        </span>
                                        <span
                                            className={classNames(
                                                "shrink-0 font-mono text-xs tabular-nums text-zinc-500",
                                                // a phone has room for the word or for this
                                                { "hidden md:inline": isMarkedTerm(tag) },
                                            )}
                                        >
                                            {note}
                                        </span>
                                    </button>
                                    {ADD_AS.map(({ as, label }) => (
                                        <button
                                            key={as}
                                            type="button"
                                            aria-label={`Add ${tag} with ${as}`}
                                            title={`Add ${tag} with ${as}`}
                                            onMouseDown={(event) => event.preventDefault()}
                                            onClick={() => add(tag, as)}
                                            className="h-7 shrink-0 rounded px-1.5 text-[11px] text-zinc-400 ring-1 ring-inset ring-zinc-700 hover:bg-zinc-700 hover:text-zinc-100 focus:outline-none focus-visible:ring-orange-500"
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
