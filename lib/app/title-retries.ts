import { logError } from "../../log";
import { getTitle } from "../page-content/page-content";
import { titleFrom } from "../tacks/tack";
import { claimTackWithoutTitle, retryTitleAt, setTitle } from "../tacks/tack-repository";
import { nextTitleTry } from "../tacks/title-retry";

// The titles that couldn't be read when a link was saved, read later: the server asks again by
// itself (instrumentation.ts), so a title is missing for a while, not for good.

// nobody waits for it, so a slow page gets longer than when adding a tack
const TIMEOUT_MS = 20_000;

// One round: the tacks whose turn it is, newest first and one at a time, so no site gets a burst.
export async function retryTitles(ownOrigin: string | undefined, limit = 10): Promise<void> {
    for (let tried = 0; tried < limit; tried++) {
        const tack = await claimTackWithoutTitle(new Date());
        if (!tack) {
            return;
        }
        const title = titleFrom(await getTitle(tack.url, { ownOrigin, timeoutMs: TIMEOUT_MS }));
        if (title) {
            await setTitle(tack.id, title);
        } else {
            await retryTitleAt(tack.id, nextTitleTry(tack.attempts, new Date()));
        }
    }
}

// A round every so often, each after the one before has finished, for as long as the server runs.
export function keepRetryingTitles(everyMs: number, ownOrigin: string | undefined): void {
    const next = () => {
        setTimeout(() => {
            retryTitles(ownOrigin)
                .catch((e: unknown) => logError("retrying titles failed", e))
                .finally(next);
        }, everyMs).unref();
    };
    next();
}
