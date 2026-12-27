import { TagsInput } from "@ark-ui/react/tags-input";
import type { KeyboardEvent, RefObject } from "react";
import { flushSync } from "react-dom";
import { termsToPills } from "./tag-pills";

// Tags typed as pills, built on Ark UI's TagsInput (keyboard, paste, editing and a11y), with
// tack's tag rules: # stripped, lowercase, no spaces, no empty or duplicate tags. Ark owns the
// text being typed; read it from the input (inputRef) when you need it, e.g. on submit.
// The cursor always sits after the last pill: a new pill appears where you type, Backspace
// highlights the pill next to the cursor, a second Backspace deletes it; ←/→ move between pills.

// What a list of tags plus whatever is still typed becomes.
export function withPending(tags: string[], typed: string): string[] {
    return termsToPills([...tags, typed].join(" "));
}

// dark: the navbar; light: on a page (e.g. editing a tack's tags), matching the tag chips
const TONES = {
    dark: {
        pill: "bg-orange-950 text-orange-300 data-[highlighted]:bg-orange-600 data-[highlighted]:text-zinc-950 data-[highlighted]:ring-2 data-[highlighted]:ring-orange-300",
        remove: "hover:text-orange-100",
        itemInput: "bg-zinc-700 text-zinc-50",
        input: "text-zinc-50 placeholder:text-zinc-500",
    },
    light: {
        pill: "bg-orange-50 text-orange-800 ring-1 ring-inset ring-orange-200 data-[highlighted]:bg-orange-600 data-[highlighted]:text-white data-[highlighted]:ring-orange-600",
        remove: "hover:text-orange-950",
        itemInput: "bg-white text-zinc-900 ring-1 ring-zinc-300",
        input: "text-zinc-900 placeholder:text-zinc-400",
    },
};

export default function PillTagsInput({
    value,
    onValueChange,
    placeholder,
    label,
    inputRef,
    onInputKeyDown,
    className = "",
    tone = "dark",
}: {
    value: string[];
    onValueChange: (tags: string[]) => void;
    placeholder: string;
    label: string;
    inputRef?: RefObject<HTMLInputElement | null>;
    onInputKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
    className?: string;
    tone?: keyof typeof TONES;
}) {
    const styles = TONES[tone];
    return (
        <TagsInput.Root
            value={value}
            // drawn before the next click or key: Ark works out a change from the tags as last drawn,
            // so a second one before that would undo the first (a removed tag came back). Once Ark
            // is done with this one, not halfway: it moves the highlight after changing the tags
            onValueChange={(details) =>
                queueMicrotask(() =>
                    flushSync(() => onValueChange(termsToPills(details.value.join(" ")))),
                )
            }
            // a tag never has a space: space and comma commit, like Enter
            delimiter={/[\s,]+/}
            // reject what would clean up to nothing or to a tag already there
            validate={(details) => {
                const [tag] = termsToPills(details.inputValue);
                return tag !== undefined && !details.value.includes(tag);
            }}
            addOnPaste
            editable
            blurBehavior="add"
            translations={{ deleteTagTriggerLabel: (tag) => `Remove tag ${tag}` }}
            className={`flex min-w-[8rem] flex-1 shrink-0 ${className}`}
        >
            <TagsInput.Label className="sr-only">{label}</TagsInput.Label>
            <TagsInput.Control className="flex flex-1 flex-nowrap items-center gap-1">
                {value.map((tag, index) => (
                    <TagsInput.Item key={tag} index={index} value={tag}>
                        <TagsInput.ItemPreview
                            className={`tag-pill inline-flex h-6 shrink-0 items-center rounded pl-2 font-mono text-xs ${styles.pill}`}
                        >
                            <TagsInput.ItemText>{tag}</TagsInput.ItemText>
                            <TagsInput.ItemDeleteTrigger
                                className={`grid h-6 w-6 place-items-center rounded ${styles.remove}`}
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
                            </TagsInput.ItemDeleteTrigger>
                        </TagsInput.ItemPreview>
                        <TagsInput.ItemInput
                            className={`h-6 w-24 rounded px-2 font-mono text-xs focus:outline-none ${styles.itemInput}`}
                        />
                    </TagsInput.Item>
                ))}
                <TagsInput.Input
                    ref={inputRef}
                    placeholder={placeholder}
                    onKeyDown={onInputKeyDown}
                    className={`h-7 min-w-[6rem] flex-1 border-none bg-transparent font-mono text-[13px] focus:outline-none ${styles.input}`}
                />
            </TagsInput.Control>
            <TagsInput.HiddenInput />
        </TagsInput.Root>
    );
}
