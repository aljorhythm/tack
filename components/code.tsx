// A block of code or JSON; long lines scroll inside it.
export default function Code({ children }: { children: string }) {
    return (
        <pre className="overflow-x-auto rounded-md bg-zinc-900 px-3 py-2 font-mono text-xs leading-relaxed text-zinc-100">
            {children}
        </pre>
    );
}
