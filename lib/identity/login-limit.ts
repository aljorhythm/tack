import { createHash } from "crypto";
import { isIPv4, isIPv6 } from "net";

// Slows down guessing passwords: failed logins are counted, and past a limit every login it covers
// is refused, right password or not, until the count starts again.
export const LOGIN_LIMIT_WINDOW_MS = 15 * 60 * 1000;

const MAX_PER_ACCOUNT = 10; // from one address, so nobody else can lock you out
const MAX_PER_ADDRESS = 100; // at any account: one password tried on many

export type LoginLimit = { key: string; max: number };

// What a login counts towards, the account's limit first. The keys are hashes, so the stored counts
// hold no email or address in plain text.
export function loginLimits(email: string, address: string): [LoginLimit, LoginLimit] {
    const key = (...parts: string[]) =>
        createHash("sha256").update(JSON.stringify(parts)).digest("hex");
    return [
        { key: key("account", address, email.toLowerCase()), max: MAX_PER_ACCOUNT },
        { key: key("address", address), max: MAX_PER_ADDRESS },
    ];
}

// Who is asking: the address Railway puts in x-real-ip. Not x-forwarded-for, which a client can send
// with any address in it, for a new count each time.
export function clientAddress(headers: Headers): string {
    const address = (headers.get("x-real-ip") ?? "").trim();
    const mapped = address.replace(/^::ffff:/i, "");
    if (isIPv4(mapped)) {
        return mapped;
    }
    return isIPv6(address) ? ipv6Network(address) : "unknown";
}

// The first 4 groups (/64): one customer has all the addresses in it.
function ipv6Network(address: string): string {
    const groupsIn = (half: string) => (half ? half.split(":") : []);
    const [, afterZeros] = address.split("::");
    const start = groupsIn(address.replace(/::.*$/, ""));
    const end = groupsIn(afterZeros ?? "");
    const zeros =
        afterZeros === undefined ? [] : Array<string>(8 - start.length - end.length).fill("0");
    return [...start, ...zeros, ...end].slice(0, 4).join(":");
}

// Seconds to wait when a count is past its limit, or null when the login can go ahead.
export function retryAfterSeconds(
    counts: { count: number; max: number; expires_at: Date }[],
    now: Date,
): number | null {
    const waits = counts
        .filter(({ count, max }) => count > max)
        .map(({ expires_at }) => Math.ceil((expires_at.getTime() - now.getTime()) / 1000));
    return waits.length > 0 ? Math.max(...waits) : null;
}

export function tooManyTriesMessage(seconds: number): string {
    const minutes = Math.ceil(seconds / 60);
    return `Too many tries. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
