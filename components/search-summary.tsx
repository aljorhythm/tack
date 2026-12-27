import classNames from "classnames";
import type { TagSearch } from "../lib/tacks/tag-boxes";
import { searchSummary } from "../lib/tacks/tag-boxes";

// What a search finds, in plain English: "testing and (react or playwright), not later". With
// onRemove, each tag has a × that takes it out of the search.
export default function SearchSummary({
    search,
    onRemove,
    tone = "light",
    className = "",
}: {
    search: TagSearch;
    onRemove?: (tag: string) => void;
    tone?: "light" | "dark";
    className?: string;
}) {
    const dark = tone === "dark";
    const word = dark ? "text-zinc-400" : "text-zinc-500";

    function chip(tag: string, excluded: boolean) {
        return (
            <span
                key={tag}
                data-excluded={excluded ? "" : undefined}
                className={classNames(
                    "summary-tag inline-flex h-5 items-center rounded font-mono text-[11px]",
                    onRemove ? "pl-1.5" : "px-1.5",
                    dark
                        ? "bg-zinc-800 text-zinc-200"
                        : "bg-orange-50 text-orange-800 ring-1 ring-inset ring-orange-200",
                    {
                        "line-through": excluded,
                        "!bg-zinc-100 !text-zinc-500 !ring-zinc-200": excluded && !dark,
                    },
                )}
            >
                {tag}
                {onRemove ? (
                    <button
                        type="button"
                        aria-label={`Remove ${tag} from the search`}
                        onClick={() => onRemove(tag)}
                        className={classNames(
                            "grid h-5 w-5 place-items-center rounded no-underline",
                            dark ? "hover:text-white" : "hover:text-orange-950",
                        )}
                    >
                        <svg
                            width="8"
                            height="8"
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
                ) : null}
            </span>
        );
    }

    // the spaces between parts are for reading it out (and its text); gap spaces it on screen
    const between = (text: string, key: string) => [
        " ",
        <span key={key} className={word}>
            {text}
        </span>,
        " ",
    ];

    return (
        <span
            className={classNames(
                "search-summary inline-flex flex-wrap items-center gap-1",
                className,
            )}
        >
            {searchSummary(search).map((part, index) => {
                if (part.kind === "and") {
                    return between("and", `and-${index}`);
                }
                if (part.kind === "not") {
                    // "…, not later, not reading"
                    return part.tags.flatMap((tag, i) => [
                        index > 0 || i > 0 ? (
                            <span key={`comma-${tag}`} className={word}>
                                ,
                            </span>
                        ) : null,
                        ...between("not", `not-${tag}`),
                        chip(tag, true),
                    ]);
                }
                if (part.tags.length === 1) {
                    return part.tags.map((tag) => chip(tag, false));
                }
                return (
                    <span key={`box-${index}`} className="inline-flex flex-wrap items-center gap-1">
                        <span className={word}>(</span>
                        {part.tags.flatMap((tag, i) => [
                            i > 0 ? between("or", `or-${i}`) : [],
                            chip(tag, false),
                        ])}
                        <span className={word}>)</span>
                    </span>
                );
            })}
        </span>
    );
}
