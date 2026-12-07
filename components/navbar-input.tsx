import { FaSearch, FaPlus } from "react-icons/fa";
import type { IconType } from "react-icons";
import type { ClipboardEvent, KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import api from "../lib/client/api";
import classNames from "classnames";
import { getFirstParamValue } from "../lib/web/request";
import { Command } from "./command";
import { termsToPills, toInputString } from "./tag-pills";
import PillTagsInput, { withPending } from "./pill-tags-input";

enum NavbarInputMode {
    Search = "search",
    Add = "add",
}

type NavbarModeDetails = {
    className: string;
    icon: IconType;
    onTrigger: Function;
    btnText: string;
    loadingText?: string;
};

const URL_PLACEHOLDER = "Tack a url https://...";

export default function NavbarInput({ username }: { username: string }) {
    const [mode, setMode] = useState<NavbarInputMode>(NavbarInputMode.Add);
    const router = useRouter();
    // add mode: a url field, then the tags as pills; search mode: only the tags
    const urlRef = useRef<HTMLInputElement | null>(null);
    const tagsRef = useRef<HTMLInputElement | null>(null);
    const [url, setUrl] = useState<string>("");
    const [pills, setPills] = useState<string[]>([]);
    const [loadingText, setLoadingText] = useState<string | undefined | null>(null);
    // the tags field only exists once there's a url: focus it after it renders
    const [focusTags, setFocusTags] = useState(false);
    useEffect(() => {
        if (focusTags) {
            tagsRef.current?.focus();
            setFocusTags(false);
        }
    }, [focusTags]);

    function focusMain() {
        (mode === NavbarInputMode.Add ? urlRef : tagsRef).current?.focus();
    }

    function tackCommandHandler(event: Event) {
        if ((event as CustomEvent).detail.command === Command.focus_nav_add) {
            setMode(NavbarInputMode.Add);
            urlRef.current?.focus();
        }
    }

    useEffect(() => {
        document.addEventListener("tack_command", tackCommandHandler);
        return () => {
            document.removeEventListener("tack_command", tackCommandHandler);
        };
    });

    // depend on the query string, not the router's query object, so a new object with the same
    // query doesn't reset what's being typed
    const routeQuery = getFirstParamValue(router?.query, "query");
    useEffect(() => {
        setUrl("");
        setPills(routeQuery ? termsToPills(routeQuery) : []);
        if (routeQuery) {
            setMode(NavbarInputMode.Search);
        }
    }, [routeQuery]);

    // what's typed in the tags field but not yet a pill (Ark owns it)
    function typedTag() {
        return tagsRef.current?.value ?? "";
    }

    function reset() {
        setUrl("");
        setPills([]);
    }

    function setModeOnClick(mode: NavbarInputMode) {
        setMode(mode);
        reset();
    }

    async function addTack() {
        // a tag still being typed counts too
        const tags = withPending(pills, typedTag());
        const id = await api.addTack(toInputString({ text: url, pills: tags }));
        if (id) {
            router.push({ pathname: `/profile/${username}` });
        }
    }

    async function search() {
        const query = { query: withPending(pills, typedTag()).join(" ") };
        router.push(
            { pathname: `/profile/[username]`, query: query },
            { pathname: `/profile/${username}`, query: query },
        );
    }

    const modeDetails: { [key in NavbarInputMode]: NavbarModeDetails } = {
        [NavbarInputMode.Add]: {
            icon: FaPlus,
            className: "add-mode",
            onTrigger: addTack,
            btnText: "add",
            loadingText: "adding...",
        },
        [NavbarInputMode.Search]: {
            icon: FaSearch,
            className: "search-mode",
            onTrigger: search,
            btnText: "search",
        },
    };

    useEffect(() => {
        focusMain();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode]);

    async function triggerAction(modeDetails: NavbarModeDetails): Promise<void> {
        if (modeDetails.loadingText) {
            setLoadingText(modeDetails.loadingText);
        }
        try {
            await modeDetails.onTrigger();
        } catch {}
        setLoadingText(null);
        reset();
    }

    function isEnter(event: KeyboardEvent<HTMLInputElement>) {
        return event.code === "Enter" || event.code === "NumpadEnter" || event.key === "Enter";
    }

    // url field: Enter submits; space or Tab after the url moves on to the tags
    function onUrlKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (isEnter(event)) {
            triggerAction(modeDetails[mode]);
            return;
        }
        const atEnd = event.currentTarget.selectionStart === url.length;
        if (
            (event.key === " " || (event.key === "Tab" && !event.shiftKey)) &&
            url.trim() &&
            atEnd
        ) {
            event.preventDefault();
            setUrl(url.trim());
            setFocusTags(true);
        }
    }

    // pasting "url tag tag" into the url field splits it into the url and pills
    function onUrlPaste(event: ClipboardEvent<HTMLInputElement>) {
        const words = event.clipboardData.getData("text").trim().split(/\s+/);
        if (url === "" && words.length > 1) {
            event.preventDefault();
            setUrl(words[0]);
            setPills(withPending(pills, words.slice(1).join(" ")));
            setFocusTags(true);
        }
    }

    // tags field: Enter submits (with any tag still typed); Backspace with nothing left goes back
    // to the end of the url
    function onTagsKeyDown(event: KeyboardEvent<HTMLInputElement>) {
        if (isEnter(event)) {
            triggerAction(modeDetails[mode]);
            return;
        }
        // nothing typed yet: a space or comma has nothing to commit, so don't let it in
        if ((event.key === " " || event.key === ",") && event.currentTarget.value.trim() === "") {
            event.preventDefault();
            return;
        }
        if (
            mode === NavbarInputMode.Add &&
            event.key === "Backspace" &&
            event.currentTarget.value === "" &&
            pills.length === 0
        ) {
            event.preventDefault();
            urlRef.current?.focus();
        }
    }

    const CurrentIcon = modeDetails[mode].icon;

    return loadingText ? (
        <div className="h-9 flex items-center font-mono text-sm text-zinc-400">{loadingText}</div>
    ) : (
        <div className="flex w-full items-center gap-2">
            {Object.entries(modeDetails)
                .filter(([modeKey]) => {
                    return mode !== modeKey;
                })
                .map(([modeKey, details]) => {
                    const Icon = details.icon;
                    return (
                        <Icon
                            key={modeKey}
                            className={classNames(
                                "set-mode-icon shrink-0 text-zinc-400 hover:text-zinc-100 hover:cursor-pointer",
                                details.className,
                            )}
                            onClick={() => setModeOnClick(modeKey as NavbarInputMode)}
                        />
                    );
                })}

            <div
                className="nav-input-box flex h-9 min-w-0 flex-1 flex-nowrap items-center gap-x-2 overflow-x-auto rounded-md bg-zinc-800 px-3 ring-1 ring-inset ring-zinc-700 [scrollbar-width:none] focus-within:ring-orange-500"
                onClick={(event) => event.target === event.currentTarget && focusMain()}
            >
                <CurrentIcon className="shrink-0 text-zinc-400" />
                {mode === NavbarInputMode.Add ? (
                    <input
                        ref={urlRef}
                        value={url}
                        onKeyDown={onUrlKeyDown}
                        onPaste={onUrlPaste}
                        type="text"
                        aria-label="Url to tack"
                        // grows with the url, so the tags follow right after it
                        size={Math.max(url.length, 8)}
                        className={classNames(
                            "h-7 shrink-0 border-none bg-transparent font-mono text-[13px] text-zinc-50 placeholder:text-zinc-500 focus:outline-none",
                            { "flex-1": url === "" },
                        )}
                        placeholder={URL_PLACEHOLDER}
                        onChange={(e) => setUrl(e.target.value)}
                    />
                ) : (
                    <></>
                )}
                {mode === NavbarInputMode.Search || url !== "" ? (
                    <PillTagsInput
                        value={pills}
                        onValueChange={setPills}
                        placeholder={mode === NavbarInputMode.Search ? "Filter by tags" : "tags"}
                        label={mode === NavbarInputMode.Search ? "Filter by tags" : "Tags"}
                        inputRef={tagsRef}
                        onInputKeyDown={onTagsKeyDown}
                    />
                ) : (
                    <></>
                )}
            </div>

            <button
                className="h-9 shrink-0 rounded-md bg-orange-600 px-4 text-sm font-semibold text-zinc-950 hover:bg-orange-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                onClick={() => triggerAction(modeDetails[mode])}
            >
                {modeDetails[mode].btnText}
            </button>
        </div>
    );
}
