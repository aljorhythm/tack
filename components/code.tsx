import CopyButton from "./copy-button";

const onDark =
    "border border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700 hover:text-white";

// A block of code or JSON, with a button that copies it; long lines scroll inside it, beside the
// button and never under it. `name` says what it is, for the button: "the command".
export default function Code({ children, name }: { children: string; name: string }) {
    return (
        <div className="flex items-start gap-2 rounded-md bg-zinc-900 p-2">
            <pre
                // a stop for the Tab key, so the arrow keys can scroll it
                tabIndex={0}
                role="group"
                aria-label={name}
                className="min-w-0 flex-1 self-center overflow-x-auto px-1 font-mono text-xs leading-relaxed text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
                {children}
            </pre>
            <CopyButton text={children} name={`Copy ${name}`} className={onDark} />
        </div>
    );
}
