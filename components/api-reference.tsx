import type { EndpointDoc, Field } from "../lib/docs/reference";
import Code from "./code";

function Fields({ title, fields }: { title: string; fields: Field[] }) {
    return fields.length === 0 ? null : (
        <div>
            <h4 className="text-xs font-semibold text-zinc-500">{title}</h4>
            <dl className="mt-1 divide-y divide-zinc-100">
                {fields.map(({ name, type, optional, description }) => (
                    <div key={name} className="flex flex-wrap items-baseline gap-x-3 py-1 text-sm">
                        <dt className="font-mono text-[13px] text-zinc-900">{name}</dt>
                        <dd className="text-xs text-zinc-500">
                            {type}
                            {optional ? ", optional" : ""}
                        </dd>
                        {description ? <dd className="text-zinc-700">{description}</dd> : null}
                    </div>
                ))}
            </dl>
        </div>
    );
}

// What a call needs, as the reference says it.
function needsText(needs: EndpointDoc["needs"]): string | null {
    if (needs === "key") {
        return "Send an API key itself, not a token.";
    }
    return needs ? `Scope: ${needs}; a key without it gets 403.` : null;
}

// The endpoints, made from lib/docs/api.ts.
export default function ApiReference({ endpoints }: { endpoints: EndpointDoc[] }) {
    return (
        <>
            {endpoints.map((endpoint) => (
                <section
                    key={endpoint.id}
                    id={endpoint.id}
                    aria-label={endpoint.summary}
                    className="endpoint min-w-0 scroll-mt-4 space-y-3 border-t border-zinc-200 py-5"
                >
                    <h3 className="text-base font-semibold text-zinc-900">{endpoint.summary}</h3>
                    <p className="break-all font-mono text-[13px] text-zinc-700">
                        <b className="mr-2 font-semibold text-orange-800">{endpoint.method}</b>
                        {endpoint.path}
                    </p>
                    <p className="text-sm text-zinc-700">
                        {endpoint.details} {needsText(endpoint.needs)}
                    </p>
                    <Fields title="Takes" fields={endpoint.request} />
                    <Code name={`the call: ${endpoint.summary}`}>{endpoint.curl}</Code>
                    {endpoint.answer.status === 204 ? (
                        <p className="text-sm text-zinc-700">Answers 204, with nothing.</p>
                    ) : (
                        <>
                            <Fields
                                title={
                                    endpoint.answer.status === 200
                                        ? "Answers"
                                        : `Answers ${endpoint.answer.status}`
                                }
                                fields={endpoint.answer.fields}
                            />
                            <Code name={`the answer: ${endpoint.summary}`}>
                                {endpoint.answer.example}
                            </Code>
                        </>
                    )}
                    {endpoint.refusal ? (
                        <p className="text-sm text-zinc-700">
                            Answers <b className="font-semibold">{endpoint.refusal.status}</b> when{" "}
                            {endpoint.refusal.when}:{" "}
                            <code className="font-mono text-[13px] [overflow-wrap:anywhere]">
                                {endpoint.refusal.example}
                            </code>
                        </p>
                    ) : null}
                </section>
            ))}
        </>
    );
}
