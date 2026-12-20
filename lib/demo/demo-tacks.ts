import archive from "../../scripts/demo-tacks.json";
import type { Backend } from "../client/backend";
import { hrefWithQuery } from "../client/backend";
import { parseArchive } from "../tacks/archive";
import type { Tack } from "../tacks/tack";
import { mergeTags, parseTackInput } from "../tacks/tack";
import { countTags, tagsFrom } from "../tacks/tags";

export const DEMO_USERNAME = archive.username;

// The demo's tacks: kept in the page, changed by the demo's own version of the API, with the same
// rules as the server's (lib/app/user.ts). Leaving or reloading the page starts over.
export type DemoTacks = {
    backend: Backend;
    tacks: () => Tack[];
    // for React's useSyncExternalStore
    subscribe: (onChange: () => void) => () => void;
};

export function demoTacks(now: () => Date = () => new Date()): DemoTacks {
    let nextId = 1;
    const newTack = (tack: Omit<Tack, "id" | "userId">): Tack => ({
        ...tack,
        id: `demo-${nextId++}`,
        userId: DEMO_USERNAME,
    });
    // newest first, like the server's
    let tacks = parseArchive(archive)
        .map(newTack)
        .sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
    const listeners = new Set<() => void>();

    function change(changed: Tack[]) {
        tacks = changed;
        listeners.forEach((onChange) => onChange());
    }

    function setTags(id: string, tags: string[]) {
        change(tacks.map((tack) => (tack.id === id ? { ...tack, tags } : tack)));
    }

    return {
        tacks: () => tacks,
        subscribe(onChange) {
            listeners.add(onChange);
            return () => listeners.delete(onChange);
        },
        backend: {
            tacksHref: (_, query) => hrefWithQuery("/demo", query),
            api: {
                async getMyTags() {
                    return countTags(tacks).sort((a, b) => b.count - a.count);
                },
                async addTack(inputString) {
                    const { url, tags } = parseTackInput({ inputString });
                    const existing = tacks.find((tack) => tack.url === url);
                    if (existing) {
                        const merged = mergeTags(existing.tags, tags);
                        setTags(existing.id, merged.tags);
                        return { id: existing.id, alreadySaved: { addedTags: merged.added } };
                    }
                    // no title: reading the page for one takes the server
                    const tack = newTack({ url, tags, title: null, created_at: now() });
                    change([tack, ...tacks]);
                    return { id: tack.id };
                },
                async editMyTack(id, tagsString) {
                    setTags(id, tagsFrom(tagsString.split(" ")));
                    return true;
                },
                async getMyTack(id) {
                    return tacks.find((tack) => tack.id === id)!;
                },
                async deleteMyTack(id) {
                    change(tacks.filter((tack) => tack.id !== id));
                    return true;
                },
                // not offered in the demo: reading a page's text takes the server
                async getTackText() {
                    return null;
                },
            },
        },
    };
}
