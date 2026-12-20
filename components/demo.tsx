import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import { createContext, useContext, useState, useSyncExternalStore } from "react";
import { BackendContext } from "../lib/client/backend";
import type { DemoTacks } from "../lib/demo/demo-tacks";
import { DEMO_USERNAME, demoTacks } from "../lib/demo/demo-tacks";
import { matchesTagQuery, parseTagQuery } from "../lib/tacks/tag-query";
import { countTags } from "../lib/tacks/tags";
import { getFirstParamValue } from "../lib/web/params";
import Layout from "./layout";
import { DemoNavbar } from "./navbar";
import ProfileView from "./profile-view";
import { hasSearch } from "./tag-sidebar";

// The tack screens on sample tacks kept in the page: nothing is sent to the server.

const DemoTacksContext = createContext<DemoTacks | null>(null);

// The demo's tacks, for the page and the navbar around it.
export function DemoLayout({ children }: { children: ReactNode }) {
    const [demo] = useState(() => demoTacks());
    return (
        <DemoTacksContext.Provider value={demo}>
            <BackendContext.Provider value={demo.backend}>
                <Layout navbar={<DemoNavbar username={DEMO_USERNAME} />}>{children}</Layout>
            </BackendContext.Provider>
        </DemoTacksContext.Provider>
    );
}

export default function Demo() {
    const demo = useContext(DemoTacksContext)!;
    const tacks = useSyncExternalStore(demo.subscribe, demo.tacks, demo.tacks);
    const query = getFirstParamValue(useRouter().query, "query");
    const parsed = parseTagQuery(query ?? "");
    const found =
        query === null ? tacks : tacks.filter((tack) => matchesTagQuery(parsed, tack.tags));
    return (
        <div className="grid min-w-0 gap-4">
            <p className="mx-auto w-full max-w-6xl px-4 text-sm text-zinc-600">
                <span className="block rounded-md border border-orange-200 bg-orange-50 px-3 py-2">
                    <b className="font-semibold text-orange-800">Demo.</b> Search, tack a url, edit
                    and delete: changes stay in this page and are gone when you leave or reload it.{" "}
                    <Link href="/signup" className="text-orange-800 underline">
                        Sign up
                    </Link>{" "}
                    to keep your own.
                </span>
            </p>
            <ProfileView
                username={DEMO_USERNAME}
                tacks={found}
                query={query}
                tags={countTags(hasSearch(query) ? found : tacks)}
                total={tacks.length}
                canEdit
                // reading a page's text takes the server
                canReadText={false}
            />
        </div>
    );
}
