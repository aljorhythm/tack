import { tagsFrom } from "./tags";
import { titleFrom } from "./tack";
import type { Tack } from "./tack";

// The file a user downloads with all their tacks, and can import again.
export const ARCHIVE_VERSION = 1;

export type ArchivedTack = {
    url: string;
    tags: string[];
    title: string | null;
    created_at: string;
};

export type Archive = {
    version: number;
    exported_at: string;
    username: string;
    tacks: ArchivedTack[];
};

export type ImportableTack = {
    url: string;
    tags: string[];
    title: string | null;
    created_at: Date;
};

export type ImportResponse = { imported: number; skipped: number };

export function toArchive(username: string, tacks: Tack[], now: Date): Archive {
    return {
        version: ARCHIVE_VERSION,
        exported_at: now.toISOString(),
        username,
        tacks: tacks.map((tack) => ({
            url: tack.url,
            tags: tack.tags,
            title: tack.title,
            created_at: new Date(tack.created_at).toISOString(),
        })),
    };
}

export class InvalidArchiveError extends Error {}

function parseTack(raw: any, index: number): ImportableTack {
    const fail = (reason: string) => {
        throw new InvalidArchiveError(`tack ${index + 1}: ${reason}`);
    };
    if (!raw || typeof raw !== "object") {
        fail("is not an object");
    }
    if (typeof raw.url !== "string" || !raw.url.trim()) {
        fail("url is missing");
    }
    if (!Array.isArray(raw.tags) || raw.tags.some((tag: unknown) => typeof tag !== "string")) {
        fail("tags must be a list of text");
    }
    if (raw.title !== null && typeof raw.title !== "string") {
        fail("title must be text or empty");
    }
    const created_at = new Date(raw.created_at);
    if (typeof raw.created_at !== "string" || isNaN(created_at.getTime())) {
        fail("created_at is not a date");
    }
    return {
        url: raw.url.trim(),
        tags: tagsFrom(raw.tags),
        title: titleFrom(raw.title),
        created_at,
    };
}

export function parseArchive(raw: any): ImportableTack[] {
    if (!raw || typeof raw !== "object") {
        throw new InvalidArchiveError("not a tack export file");
    }
    if (raw.version !== ARCHIVE_VERSION) {
        throw new InvalidArchiveError(`unsupported export version: ${raw.version}`);
    }
    if (!Array.isArray(raw.tacks)) {
        throw new InvalidArchiveError("tacks must be a list");
    }
    return raw.tacks.map(parseTack);
}

// Two tacks with the same key are the same tack; import skips ones the user already has.
export function archiveKey(tack: { url: string; created_at: Date }): string {
    return `${new Date(tack.created_at).toISOString()} ${tack.url}`;
}

const e = { toArchive, parseArchive, archiveKey };
export default e;
