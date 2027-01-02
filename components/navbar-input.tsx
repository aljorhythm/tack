import { FaPlus } from "react-icons/fa";
import type { ClipboardEvent, FormEvent, KeyboardEvent, MouseEvent, RefObject } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/router";
import api from "../lib/client/api";
import { getFirstParamValue } from "../lib/web/params";
import { COMMAND_DETAIL, Command } from "./command";
import { toInputString } from "./tag-pills";
import PillTagsInput, { withPending } from "./pill-tags-input";
import { typedIn } from "./typed-in";
import TagSearchInput, { resolveTyped } from "./tag-search-input";
import { useToast } from "./toast";
import { errorMessage } from "../lib/shared/error-message";
import type { PopularTag } from "../lib/tacks/tack";
import type { TagSearch } from "../lib/tacks/tag-boxes";
import { addTag, emptySearch, searchFromQuery, searchQuery } from "../lib/tacks/tag-boxes";

// One field, no modes: it searches by tags until it gets a url, which it tacks (with tags typed
// after it). Escape, × or deleting the url goes back to searching.

// Text starting http:// or https:// (any case: phones capitalise the first letter) is a url. A tag
// can start that way too (sanitizeTag only drops #s and lowercases); type # first to search for it.
export function isUrlStart(text: string): boolean {
    return /^https?:\/\//i.test(text);
}

// only the scheme: the url is being typed, so typing goes on in the url field
const SCHEME_ONLY = /^https?:\/\/$/i;

// what tacking a url you already have tells you
export function alreadySavedMessage(addedTags: string[]): string {
    return addedTags.length > 0 ? `Already saved: added ${addedTags.join(" ")}` : "Already saved";
}

// focus a field with the cursor at the end of what's in it
function focusAtEnd(input: HTMLInputElement | null) {
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
}

function isEnter(event: KeyboardEvent<HTMLInputElement>) {
    return event.code === "Enter" || event.code === "NumpadEnter" || event.key === "Enter";
}

function CloseIcon() {
    return (
        <svg
            width="12"
            height="12"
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

const kbd = "rounded bg-zinc-800 px-1 font-mono text-zinc-200 ring-1 ring-inset ring-zinc-700";

export default function NavbarInput({ username }: { username: string }) {
    const router = useRouter();
    const [toast] = useToast();
    const hintId = useId();
    // depend on the query string, not the router's query object, so a new object with the same
    // query doesn't reset what's being typed
    const routeQuery = getFirstParamValue(router?.query, "query");
    const searchRef = useRef<HTMLInputElement | null>(null);
    // tacking: a url field, then its tags as pills
    const urlRef = useRef<HTMLInputElement | null>(null);
    const tagsRef = useRef<HTMLInputElement | null>(null);
    // a url means tacking; none means searching
    const [url, setUrl] = useState<string>("");
    const tacking = url !== "";
    const [pills, setPills] = useState<string[]>([]);
    // the tags to search by, in boxes joined by and (a box is "either of these"), plus without
    // tags; a query the boxes can't hold (typed in the url) starts empty. Kept while tacking, so
    // going back to searching finds it as it was.
    const [search, setSearch] = useState<TagSearch>(searchFromQuery(routeQuery) ?? emptySearch());
    // searches made with the button: each starts the field afresh, as what was typed is a pill now
    const [buttonSearches, setButtonSearches] = useState(0);
    // my tags with counts, for the search suggestions
    const [myTags, setMyTags] = useState<PopularTag[]>([]);
    useEffect(() => {
        void api.getMyTags().then(setMyTags);
    }, []);
    const [loadingText, setLoadingText] = useState<string | null>(null);

    // the field is focused when the page loads, unless something else is: the header shows it once
    // it knows who you are, and by then you may be typing in a field on the page
    useEffect(() => {
        if (document.activeElement === document.body) {
            focusAtEnd(searchRef.current);
        }
    }, []);

    // switching between searching and tacking swaps the fields: focus the new one once it's
    // rendered
    const focusNext = useRef<RefObject<HTMLInputElement | null> | null>(null);
    useEffect(() => {
        if (focusNext.current) {
            focusAtEnd(focusNext.current.current);
            focusNext.current = null;
        }
    });

    function tackCommandHandler(event: Event) {
        if (
            event instanceof CustomEvent &&
            COMMAND_DETAIL.parse(event.detail).command === Command.focus_nav_add
        ) {
            focusAtEnd((tacking ? urlRef : searchRef).current);
        }
    }

    useEffect(() => {
        document.addEventListener("tack_command", tackCommandHandler);
        return () => {
            document.removeEventListener("tack_command", tackCommandHandler);
        };
    });

    // a new query in the url (e.g. a tag clicked) replaces what's in the field; adjusted while
    // rendering rather than in an effect (https://react.dev/learn/you-might-not-need-an-effect)
    const [shownQuery, setShownQuery] = useState(routeQuery);
    if (routeQuery !== shownQuery) {
        setShownQuery(routeQuery);
        setUrl("");
        setPills([]);
        setSearch(searchFromQuery(routeQuery) ?? emptySearch());
    }

    // "url tag tag" in the field: tack the url with those tags. Only the scheme means you're typing
    // the url, so go on typing it; a whole url (pasted, or a phone keyboard's clipboard chip) is
    // done, so on to its tags.
    function startTack(text: string) {
        const typed = text.trim();
        setUrl(typed.replace(/\s.*$/s, ""));
        setPills(withPending([], typed.replace(/^\S+/, "")));
        focusNext.current = SCHEME_ONLY.test(typed) ? urlRef : tagsRef;
    }

    function backToSearch() {
        setUrl("");
        setPills([]);
        focusNext.current = searchRef;
    }

    // the search field's text and pastes bubble up here, so TagSearchInput needn't know about urls
    function onSearchChange(event: FormEvent<HTMLDivElement>) {
        const field = event.target;
        if (field instanceof HTMLInputElement && isUrlStart(field.value)) {
            startTack(field.value);
        }
    }

    function onSearchPaste(event: ClipboardEvent<HTMLDivElement>) {
        const text = event.clipboardData.getData("text").trim();
        if (isUrlStart(text)) {
            event.preventDefault();
            startTack(text);
        }
    }

    function reset() {
        setUrl("");
        setPills([]);
        setSearch(emptySearch());
    }

    async function addTack() {
        // a tag still being typed counts too (Ark owns what's typed)
        const tags = withPending(pills, typedIn(tagsRef));
        setLoadingText("pinning...");
        try {
            const input = toInputString({ text: url, pills: tags });
            const { id, alreadySaved } = await api.addTack(input);
            if (alreadySaved) {
                toast(alreadySavedMessage(alreadySaved.addedTags), 4000);
            }
            if (id) {
                void router.push({ pathname: `/profile/${username}` });
            }
            reset();
        } catch (e) {
            // the url and tags stay, to try again
            setPills(tags);
            focusNext.current = tagsRef;
            toast(`Couldn't pin it: ${errorMessage(e)}`, 5000);
        }
        setLoadingText(null);
    }

    // what's chosen, plus a tag still being typed (and)
    function runSearch(
        tags: TagSearch = addTag(search, resolveTyped(myTags, search, typedIn(searchRef)), "and"),
    ) {
        const query = { query: searchQuery(tags) };
        void router.push(
            { pathname: `/profile/[username]`, query: query },
            { pathname: `/profile/${username}`, query: query },
        );
        // shown at once; searching the same again doesn't change the address, so nothing would refill it
        setSearch(tags);
    }

    function onButton() {
        if (tacking) {
            void addTack();
            return;
        }
        runSearch();
        setButtonSearches(buttonSearches + 1);
    }

    // url field: Enter tacks; Escape searches instead; space or Tab after the url moves on to the
    // tags
    function onUrlKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (isEnter(event)) {
            void addTack();
            return;
        }
        if (event.key === "Escape") {
            event.preventDefault();
            backToSearch();
            return;
        }
        const atEnd = event.currentTarget.selectionStart === url.length;
        if ((event.key === " " || (event.key === "Tab" && !event.shiftKey)) && atEnd) {
            event.preventDefault();
            setUrl(url.trim());
            focusAtEnd(tagsRef.current);
        }
    }

    // tags field: Enter tacks (with any tag still typed); Escape searches instead; Backspace with
    // nothing left goes back to the end of the url
    function onTagsKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (isEnter(event)) {
            void addTack();
            return;
        }
        if (event.key === "Escape") {
            event.preventDefault();
            backToSearch();
            return;
        }
        // nothing typed yet: a space or comma has nothing to commit, so don't let it in
        if ((event.key === " " || event.key === ",") && event.currentTarget.value.trim() === "") {
            event.preventDefault();
            return;
        }
        if (event.key === "Backspace" && event.currentTarget.value === "" && pills.length === 0) {
            event.preventDefault();
            focusAtEnd(urlRef.current);
        }
    }

    // a click on the field around the inputs goes to the url
    function onTackBoxClick(event: MouseEvent<HTMLDivElement>) {
        if (event.target === event.currentTarget) {
            focusAtEnd(urlRef.current);
        }
    }

    if (loadingText) {
        return (
            <div className="flex h-10 items-center font-mono text-sm text-zinc-400">
                {loadingText}
            </div>
        );
    }

    return (
        <div className="navbar-field relative flex w-full items-center gap-2">
            {tacking ? (
                <div
                    className="tack-box nav-input-box flex h-10 min-w-0 flex-1 items-center rounded-md bg-zinc-800 pl-3 ring-1 ring-inset ring-orange-500/60 focus-within:ring-orange-500"
                    onClick={onTackBoxClick}
                >
                    <FaPlus className="mr-2 shrink-0 text-orange-400" aria-hidden="true" />
                    <input
                        ref={urlRef}
                        value={url}
                        onKeyDown={onUrlKeyDown}
                        onChange={(event) =>
                            event.target.value.trim() === ""
                                ? backToSearch()
                                : setUrl(event.target.value)
                        }
                        type="text"
                        inputMode="url"
                        autoCapitalize="none"
                        autoCorrect="off"
                        autoComplete="off"
                        spellCheck={false}
                        enterKeyHint="go"
                        aria-label="Url to pin"
                        aria-describedby={hintId}
                        // grows with the url, so the tags follow right after it; at most part
                        // of the field, so the tags always show. Outside the tags' scrolling,
                        // so the url stays in sight (from its start, once you've left it).
                        size={Math.max(url.length, 8)}
                        onBlur={(event) => {
                            event.currentTarget.scrollLeft = 0;
                        }}
                        className="h-7 min-w-[5rem] max-w-[45%] border-none bg-transparent font-mono text-[13px] text-zinc-50 focus:outline-none"
                    />
                    <div className="ml-2 flex h-full min-w-0 flex-1 flex-nowrap items-center overflow-x-auto [scrollbar-width:none]">
                        <PillTagsInput
                            value={pills}
                            onValueChange={setPills}
                            placeholder="tags"
                            label="Tags"
                            inputRef={tagsRef}
                            onInputKeyDown={onTagsKeyDown}
                        />
                    </div>
                    <button
                        type="button"
                        aria-label="Search instead"
                        title="Search instead (Esc)"
                        // Safari doesn't focus a clicked button: keep the focus in the field
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={backToSearch}
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-r-md text-zinc-400 hover:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-400"
                    >
                        <CloseIcon />
                    </button>
                </div>
            ) : (
                <div className="contents" onChange={onSearchChange} onPaste={onSearchPaste}>
                    <TagSearchInput
                        key={buttonSearches}
                        value={search}
                        onChange={setSearch}
                        tags={myTags}
                        inputRef={searchRef}
                        onSubmit={runSearch}
                    />
                </div>
            )}

            <button
                type="button"
                className="h-10 min-w-[4.5rem] shrink-0 rounded-md bg-orange-600 px-4 text-sm font-semibold text-zinc-950 hover:bg-orange-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                onClick={onButton}
            >
                {tacking ? "pin" : "search"}
            </button>

            {tacking ? (
                // over the page, under the field, so it doesn't move anything
                <p className="tack-hint pointer-events-none absolute left-0 top-full z-30 mt-1.5 max-w-full truncate rounded bg-zinc-900/95 px-2 py-1 text-[11px] text-zinc-400 shadow">
                    <span id={hintId} className="hidden md:inline">
                        <kbd className={kbd}>Enter</kbd> pins this url ·{" "}
                        <kbd className={kbd}>Esc</kbd> to search instead
                    </span>
                    <span className="md:hidden">
                        Tap <b className="font-semibold text-orange-400">pin</b> to save it ·{" "}
                        <b className="font-semibold text-zinc-200">×</b> to search instead
                    </span>
                </p>
            ) : null}
        </div>
    );
}
