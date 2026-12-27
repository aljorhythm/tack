import type { GetStaticProps, NextPage } from "next";
import Head from "next/head";
import Link from "next/link";
import type { ReactNode } from "react";
import ApiReference from "../components/api-reference";
import Code from "../components/code";
import { ENDPOINTS } from "../lib/docs/api";
import type { EndpointDoc } from "../lib/docs/reference";
import { endpointDoc } from "../lib/docs/reference";
import { SCOPES, SCOPE_LABELS } from "../lib/identity/api-key";

type Props = { endpoints: EndpointDoc[]; scopes: [string, string][] };

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
    return (
        <section id={id} aria-label={title} className="min-w-0 scroll-mt-4 space-y-3">
            <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
            {children}
        </section>
    );
}

const Tag = ({ children }: { children: string }) => (
    <code className="rounded bg-orange-50 px-1.5 py-0.5 font-mono text-[13px] text-orange-800 ring-1 ring-inset ring-orange-200">
        {children}
    </code>
);

const SEARCHES = [
    ["testing", "tagged testing"],
    ["testing react", "tagged both"],
    ["testing | react", "tagged either"],
    ["testing -later", "tagged testing, but not later"],
    ["(testing | react) -later", "grouped"],
    ["word:practical", "with it anywhere in the title, url or tags"],
    ["site:martinfowler.com", "from that site, or a subdomain of it"],
    ["saved:week", "saved in the last 7 days; saved:month is the last 30"],
    ["saved:2026-11", "saved that month; a year or a day works too"],
    ["saved:2026-10..2026-11-15", "saved between two dates; leave one out for before or after"],
    ["is:untagged", "with no tags"],
    ['word:"domain driven"', "with those words side by side"],
] as const;

const link = "block rounded px-2 py-1 text-zinc-700 hover:bg-zinc-100";

// Built once, as a static page. The API part is made from lib/docs/api.ts.
const Docs: NextPage<Props> = ({ endpoints, scopes }) => (
    <div className="docs mx-auto grid w-full min-w-0 max-w-6xl grid-cols-1 gap-x-10 gap-y-6 px-4 md:grid-cols-[240px_minmax(0,1fr)]">
        <Head>
            <title>tack docs</title>
            <meta
                name="description"
                content="How to use tack: tacking a link, searching by tags and words, your data, API keys, connecting an agent (MCP), and the API reference with curl examples."
                key="description"
            />
        </Head>
        <nav aria-label="Docs" className="text-sm md:sticky md:top-4 md:self-start">
            <a href="#tacking" className={link}>
                Tacking a link
            </a>
            <a href="#searching" className={link}>
                Searching
            </a>
            <a href="#your-data" className={link}>
                Your data
            </a>
            <a href="#api-keys" className={link}>
                API keys
            </a>
            <a href="#agents" className={link}>
                Agents (MCP)
            </a>
            <a href="#api" className={link}>
                API
            </a>
            <ul className="hidden border-l border-zinc-200 pl-2 text-[13px] md:block">
                {endpoints.map(({ id, summary }) => (
                    <li key={id}>
                        <a href={`#${id}`} className={link}>
                            {summary}
                        </a>
                    </li>
                ))}
            </ul>
        </nav>
        <div className="min-w-0 max-w-3xl space-y-8 text-sm leading-relaxed text-zinc-700">
            <header className="space-y-1">
                <h1 className="text-xl font-semibold text-zinc-900">tack docs</h1>
                <p>tack saves links with tags, so you can find them again.</p>
            </header>
            <Section id="tacking" title="Tacking a link">
                <p>
                    Paste a url into the field at the top, type its tags with a space after each,
                    and press Enter. A tag is one word, in lowercase: use hyphens for more, like{" "}
                    <Tag>system-design</Tag>.
                </p>
                <p>
                    Tacking a url you already have adds the new tags to it. Your profile shows your
                    tacks to anyone with its address; only you can change them.
                </p>
            </Section>
            <Section id="searching" title="Searching">
                <p>
                    Type tags into the same field, or click one. A word that none of your tags match
                    is searched for in titles, urls and tags. These searches also work in a
                    profile&apos;s address (<Tag>?query=</Tag>) and in the API:
                </p>
                <dl className="divide-y divide-zinc-100">
                    {SEARCHES.map(([search, finds]) => (
                        <div key={search} className="flex flex-wrap items-baseline gap-x-3 py-1.5">
                            <dt>
                                <Tag>{search}</Tag>
                            </dt>
                            <dd>{finds}</dd>
                        </div>
                    ))}
                </dl>
            </Section>
            <Section id="your-data" title="Your data">
                <p>
                    On your own profile, download all your tacks as one file, or import one into any
                    account. Tacks you already have are skipped.
                </p>
            </Section>
            <Section id="api-keys" title="API keys">
                <p>
                    A script or an agent uses tack with an API key instead of your password. Make
                    one in{" "}
                    <Link href="/settings" className="text-orange-800 underline">
                        settings
                    </Link>
                    , one for each thing that needs it, with only the scopes it needs. Copy it then:
                    it&apos;s shown once.
                </p>
                <dl className="divide-y divide-zinc-100">
                    {scopes.map(([scope, lets]) => (
                        <div key={scope} className="flex flex-wrap items-baseline gap-x-3 py-1.5">
                            <dt>
                                <Tag>{scope}</Tag>
                            </dt>
                            <dd>{lets}</dd>
                        </div>
                    ))}
                </dl>
                <p>
                    Send it in a <Tag>token</Tag> header, or as <Tag>Authorization: Bearer</Tag>:
                </p>
                <Code>
                    {
                        'export TACK_TOKEN="tack_…"   # an API key, from settings\ncurl "https://tack.vercel.app/api/tack/tacks?query=testing" -H "token: $TACK_TOKEN"'
                    }
                </Code>
                <p>
                    A key works until you revoke it in settings, which stops it at once. For a
                    script that calls often, exchange the key for a token that lasts 15 minutes and
                    send that instead; it&apos;s faster. A token made before you revoke its key
                    still works until it expires.
                </p>
                <Code>
                    {
                        'curl -X POST "https://tack.vercel.app/api/key-tokens" -H "token: $TACK_TOKEN"\n# {"token":"tackt_…","expiresAt":"…"}'
                    }
                </Code>
            </Section>
            <Section id="agents" title="Agents (MCP)">
                <p>
                    Claude Code, an editor or any other agent that speaks MCP can use tack as tools:
                    search your tacks, read a tack&apos;s page, list your tags, save a link and
                    change a tack&apos;s tags.
                </p>
                <p>
                    <b className="font-semibold text-zinc-900">
                        Claude, or another app that signs in:
                    </b>{" "}
                    in claude.ai&apos;s settings, under connectors, add a custom connector with this
                    address. You log in to tack, see what it may do, and connect it.
                </p>
                <Code>{"https://tack.vercel.app/api/mcp"}</Code>
                <p>
                    In Claude Code, add it and sign in with <Tag>/mcp</Tag>:
                </p>
                <Code>
                    {"claude mcp add --transport http tack https://tack.vercel.app/api/mcp"}
                </Code>
                <p>
                    <b className="font-semibold text-zinc-900">With an API key,</b> where nobody is
                    there to sign in: make one in settings with <Tag>tacks:read</Tag>, and{" "}
                    <Tag>tacks:write</Tag> if it may save and tag.
                </p>
                <Code>
                    {
                        'claude mcp add --transport http tack https://tack.vercel.app/api/mcp \\\n  --header "Authorization: Bearer tack_…"'
                    }
                </Code>
                <p>
                    In another agent, add a remote (Streamable HTTP) server with the same address
                    and header. Only Claude and apps on your own computer can sign in; others need a
                    key. Settings lists your keys and connected apps: revoke or disconnect one to
                    cut it off.
                </p>
            </Section>
            <Section id="api" title="API">
                <p>
                    Everything here works from a script, a command line or an agent. Requests and
                    answers are JSON. Send an{" "}
                    <a href="#api-keys" className="text-orange-800 underline">
                        API key
                    </a>
                    ; without one, an endpoint that needs it answers 401, and one the key&apos;s
                    scopes don&apos;t allow answers 403. A token from logging in (below) works too.
                    A refusal says what&apos;s wrong in <Tag>error</Tag>, and links here in{" "}
                    <Tag>docs</Tag>.
                </p>
                <p>
                    For tools and agents: {/* a file, not a page: Link has nothing to load ahead */}
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                    <a href="/api/openapi" className="text-orange-800 underline">
                        the OpenAPI document
                    </a>{" "}
                    and{" "}
                    <a href="/llms.txt" className="text-orange-800 underline">
                        llms.txt
                    </a>
                    . A token from logging in can do anything you can; give a tool a key instead,
                    and revoke it in settings when the tool is done with it.
                </p>
                <ApiReference endpoints={endpoints} />
            </Section>
        </div>
    </div>
);

export const getStaticProps: GetStaticProps<Props> = async () => ({
    props: {
        endpoints: ENDPOINTS.map(endpointDoc),
        scopes: SCOPES.map((scope) => [scope, SCOPE_LABELS[scope]]),
    },
});

export default Docs;
