import { useEffect, useState } from "react";
import { FaCheck, FaCopy } from "react-icons/fa";
import { useToast } from "./toast";

const COPIED_MS = 2000;

const quiet = "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900";

// Copies `text`, exactly, and says whether it did: in the toast, which a screen reader hears, and on
// the button. `name` says what it copies, where several are on a page; it starts with "Copy", the
// word on the button.
export default function CopyButton({
    text,
    name,
    label = "Copy",
    className = quiet,
}: {
    text: string;
    name?: string;
    label?: string;
    className?: string;
}) {
    const [toast] = useToast();
    const [isCopied, setCopied] = useState(false);
    useEffect(() => {
        if (!isCopied) return;
        const timer = setTimeout(() => setCopied(false), COPIED_MS);
        return () => clearTimeout(timer);
    }, [isCopied]);

    async function copy() {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            toast("Copied", COPIED_MS);
        } catch {
            setCopied(false);
            toast("Couldn't copy it: select it and copy it by hand", 5000);
        }
    }

    return (
        <button
            type="button"
            aria-label={name}
            onClick={() => void copy()}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${className}`}
        >
            {isCopied ? <FaCheck aria-hidden="true" /> : <FaCopy aria-hidden="true" />}
            {isCopied ? "Copied" : label}
        </button>
    );
}
