import { FaSearch, FaPlus } from "react-icons/fa";
import type { IconType } from "react-icons";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import api from "../pages/api/client";
import classNames from "classnames";
import { getFirstParamValue } from "../pages/request";
import { Command } from "./command";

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
        setInputTextValue(getFirstParamValue(router?.query, "query") || "");
        if (router?.query?.query) {
            setMode(NavbarInputMode.Search);
        }
    }, [router.query]);

    function setModeOnClick(mode: NavbarInputMode) {
        setMode(mode);
        setInputTextValue("");
    }

    async function addTack() {
        const id = await api.addTack(inputTextValue);
        if (id) {
            router.push({ pathname: `/profile/${username}` });
        }
    }

    async function search() {
        const query = { query: inputTextValue };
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
            inputPlaceholder: "Search",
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

            <div className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md bg-zinc-800 px-3 ring-1 ring-inset ring-zinc-700 focus-within:ring-orange-500">
                <CurrentIcon className="shrink-0 text-zinc-400" />
                <input
                    ref={inputRef}
                    value={inputTextValue}
                    onKeyDown={(event) => {
                        if (event.code === "Enter" || event.code === "NumpadEnter") {
                            triggerAction(modeDetails[mode]);
                        }
                    }}
                    type="text"
                    className="min-w-0 flex-1 border-none bg-transparent font-mono text-[13px] text-zinc-50 placeholder:text-zinc-500 focus:outline-none"
                    placeholder={modeDetails[mode].inputPlaceholder}
                    onChange={(e) => setInputTextValue(e.target.value)}
                />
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
