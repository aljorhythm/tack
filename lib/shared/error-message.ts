import * as z from "zod";
import { PUBLIC_URL } from "./public-url";

// The guide and the API reference.
const DOCS_URL = `${PUBLIC_URL}/docs`;

// What the API answers when it refuses. Whoever called it, a script or an agent, may have only this
// to go by, so it says where the docs are.
export const ERROR = z.object({
    error: z.string().describe("what's wrong"),
    docs: z.string().describe("where to read how it's done"),
});

export function refusal(error: string): z.infer<typeof ERROR> {
    return { error, docs: DOCS_URL };
}

// The first thing wrong with what was parsed, and where in it.
export function firstIssue({ issues, message }: z.ZodError): {
    path: PropertyKey[];
    message: string;
} {
    return issues[0] ?? { path: [], message };
}

// What went wrong, as text: an error's message, or what was thrown if it isn't an error.
export function errorMessage(e: unknown): string {
    return e instanceof Error ? e.message : String(e);
}
