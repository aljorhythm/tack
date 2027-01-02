// The running version, from the sha and build time baked in by next.config.js (see version.js).
export type BuildVersion = { sha: string | null; builtAt: string | null };

export type VersionDisplay = {
    sha: string | null;
    href: string | null;
    builtAgo: string | null;
    builtAt: string | null;
};

export const buildVersion: BuildVersion = {
    sha: process.env.TACK_COMMIT_SHA || null,
    builtAt: process.env.TACK_BUILT_AT || null,
};

const REPO = "https://github.com/aljorhythm/tagpin";

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 365 * 24 * 3600],
    ["month", 30 * 24 * 3600],
    ["day", 24 * 3600],
    ["hour", 3600],
    ["minute", 60],
];

function timeAgo(from: Date, now: Date): string {
    const seconds = (now.getTime() - from.getTime()) / 1000;
    const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
    for (const [unit, size] of UNITS) {
        if (seconds >= size) return format.format(-Math.floor(seconds / size), unit);
    }
    return "just now";
}

export function describeVersion({ sha, builtAt }: BuildVersion, now: Date): VersionDisplay {
    const built = builtAt ? new Date(builtAt) : null;
    const validBuilt = built && !isNaN(built.getTime()) ? built : null;
    const isCommit = !!sha && sha !== "dev";
    return {
        sha: isCommit ? sha.slice(0, 7) : sha || null,
        href: isCommit ? `${REPO}/commit/${sha}` : null,
        builtAgo: validBuilt ? timeAgo(validBuilt, now) : null,
        builtAt: validBuilt ? builtAt : null,
    };
}
