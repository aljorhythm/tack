import * as z from "zod";
import { firstIssue } from "../shared/error-message";
import { tagsFrom } from "./tags";
import { TACK_JSON, titleFrom } from "./tack";
import type { Tack } from "./tack";

// The file a user downloads with all their tacks, and can import again.
export const ARCHIVE_VERSION = 1;

export const ARCHIVED_TACK = TACK_JSON.omit({ id: true, userId: true });
export type ArchivedTack = z.infer<typeof ARCHIVED_TACK>;

export const ARCHIVE = z.object({
    version: z.literal(ARCHIVE_VERSION),
    exported_at: z.iso.datetime(),
    username: z.string(),
    tacks: z.array(ARCHIVED_TACK),
});
export type Archive = z.infer<typeof ARCHIVE>;

export type ImportableTack = {
    url: string;
    tags: string[];
    title: string | null;
    created_at: Date;
};

export const IMPORT_RESPONSE = z.object({ imported: z.number().int(), skipped: z.number().int() });
export type ImportResponse = z.infer<typeof IMPORT_RESPONSE>;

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

// What an import reads of a file: only what it needs, each refusal saying what's wrong.
const IMPORTED_TACK = z.object(
    {
        url: z.string("url is missing").trim().min(1, "url is missing"),
        tags: z.array(z.string("tags must be a list of text"), "tags must be a list of text"),
        title: z.string("title must be text or empty").nullable(),
        created_at: z
            .string("created_at is not a date")
            .refine((date) => !isNaN(new Date(date).getTime()), "created_at is not a date"),
    },
    "is not an object",
);
const IMPORTED_ARCHIVE = z.object(
    {
        version: z.literal(ARCHIVE_VERSION, {
            error: (issue) => `unsupported export version: ${String(issue.input)}`,
        }),
        tacks: z.array(IMPORTED_TACK, "tacks must be a list"),
    },
    "not a tagpin export file",
);

// A file that isn't one throws the first thing wrong with it, and which tack it's in.
function importedArchive(raw: unknown): z.infer<typeof IMPORTED_ARCHIVE> {
    try {
        return IMPORTED_ARCHIVE.parse(raw);
    } catch (e) {
        const { path, message } = firstIssue(z.instanceof(z.ZodError).parse(e));
        const [field, index] = path;
        throw new InvalidArchiveError(
            field === "tacks" && typeof index === "number"
                ? `pin ${index + 1}: ${message}`
                : message,
        );
    }
}

export function parseArchive(raw: unknown): ImportableTack[] {
    return importedArchive(raw).tacks.map((tack) => ({
        url: tack.url,
        tags: tagsFrom(tack.tags),
        title: titleFrom(tack.title),
        created_at: new Date(tack.created_at),
    }));
}

// Two tacks with the same key are the same tack; import skips ones the user already has.
export function archiveKey(tack: { url: string; created_at: Date }): string {
    return `${new Date(tack.created_at).toISOString()} ${tack.url}`;
}
