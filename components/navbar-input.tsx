import { FaSearch, FaPlus } from "react-icons/fa";
import type { IconType } from "react-icons";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import api from "../pages/api/client";
import classNames from "classnames";
import { getFirstParamValue } from "../pages/request";
import { Command } from "./command";
import {
    commitTag,
    commitTerm,
    removeLastPill,
    termsToPills,
    toInputString,
    toQuery,
} from "./tag-pills";

enum NavbarInputMode {
    Search = "search",
    Add = "add",
}

type NavbarModeDetails = {
    className: string;
    icon: IconType;
    onTrigger: Function;
    btnText: string;
    inputPlaceholder: string;
    loadingText?: string;
};

export default function NavbarInput({ username }: { username: string }) {
    const [mode, setMode] = useState<NavbarInputMode>(NavbarInputMode.Add);
    const router = useRouter();
    const inputRef = useRef<HTMLInputElement | null>(null);
    const [inputTextValue, setInputTextValue] = useState<string>("");
    // add mode: tags typed after the url become pills; search mode: every term is a pill
    const [pills, setPills] = useState<string[]>([]);
    const [loadingText, setLoadingText] = useState<string | undefined | null>(null);

    function tackCommandHandler(event: Event) {
        if ((event as CustomEvent).detail.command === Command.focus_nav_add) {
            setMode(NavbarInputMode.Add);
            inputRef.current!.focus();
        }
    }

    useEffect(() => {
        document.addEventListener("tack_command", tackCommandHandler);
        return () => {
            document.removeEventListener("tack_command", tackCommandHandler);
        };
    });

    useEffect(() => {
        const query = getFirstParamValue(router?.query, "query");
        setInputTextValue("");
        setPills(query ? termsToPills(query) : []);
        if (query) {
            setMode(NavbarInputMode.Search);
        }
    }, [router.query]);

    function setModeOnClick(mode: NavbarInputMode) {
        setMode(mode);
        setInputTextValue("");
        setPills([]);
    }

    async function addTack() {
        // a tag still being typed counts too
        const id = await api.addTack(toInputString(commitTag({ text: inputTextValue, pills })));
        if (id) {
            router.push({ pathname: `/profile/${username}` });
        }
    }

    async function search() {
        const query = { query: toQuery({ text: inputTextValue, pills }) };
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
            inputPlaceholder: "Tack a url https://...",
            loadingText: "adding...",
        },
        [NavbarInputMode.Search]: {
            icon: FaSearch,
            className: "search-mode",
            onTrigger: search,
            btnText: "search",
            inputPlaceholder: "Filter by tags",
        },
    };

    useEffect(() => {
        inputRef.current!.focus();
    }, [mode]);

    async function triggerAction(modeDetails: NavbarModeDetails): Promise<void> {
        if (modeDetails.loadingText) {
            setLoadingText(modeDetails.loadingText);
        }
        try {
            await modeDetails.onTrigger();
        } catch {}
        setLoadingText(null);
        setInputTextValue("");
        setPills([]);
    }

    function applyPills(next: { text: string; pills: string[] }) {
        setInputTextValue(next.text);
        setPills(next.pills);
    }

    function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
        if (event.code === "Enter" || event.code === "NumpadEnter") {
            triggerAction(modeDetails[mode]);
            return;
        }
        const state = { text: inputTextValue, pills };
        const atEnd = event.currentTarget.selectionStart === inputTextValue.length;
        if (mode === NavbarInputMode.Search) {
            if (event.key === " " || event.key === ",") {
                // a search term never has a space: space always commits what's typed
                event.preventDefault();
                applyPills(commitTerm(state));
            } else if (event.key === "Backspace" && inputTextValue === "") {
                const next = removeLastPill(state);
                if (next !== state) {
                    event.preventDefault();
                    applyPills(next);
                }
            }
            return;
        }
        if (event.key === " " || event.key === ",") {
            const next = commitTag(state);
            if (next !== state) {
                event.preventDefault();
                applyPills(next);
            }
        } else if (event.key === "Backspace" && atEnd) {
            const next = removeLastPill(state);
            if (next !== state) {
                event.preventDefault();
                applyPills(next);
            }
        }
    }

    function removePill(tag: string) {
        setPills(pills.filter((p) => p !== tag));
        inputRef.current?.focus();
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

            <div className="flex min-h-9 min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-zinc-800 px-3 py-1 ring-1 ring-inset ring-zinc-700 focus-within:ring-orange-500">
                <CurrentIcon className="shrink-0 text-zinc-400" />
                <input
                    ref={inputRef}
                    value={inputTextValue}
                    onKeyDown={onKeyDown}
                    type="text"
                    aria-label={
                        mode === NavbarInputMode.Add
                            ? "Tack a url, then type tags"
                            : "Filter by tags"
                    }
                    className="h-7 min-w-[8rem] flex-1 border-none bg-transparent font-mono text-[13px] text-zinc-50 placeholder:text-zinc-500 focus:outline-none"
                    placeholder={modeDetails[mode].inputPlaceholder}
                    onChange={(e) => setInputTextValue(e.target.value)}
                />
                {pills.map((tag) => (
                    <span
                        key={tag}
                        className="tag-pill inline-flex h-6 items-center rounded bg-orange-950 pl-2 font-mono text-xs text-orange-300 before:content-['#']"
                    >
                        {tag}
                        <button
                            type="button"
                            aria-label={`Remove tag ${tag}`}
                            onClick={() => removePill(tag)}
                            className="grid h-6 w-6 place-items-center rounded text-orange-300 hover:text-orange-100"
                        >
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
                        </button>
                    </span>
                ))}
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
