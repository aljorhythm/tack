import * as z from "zod";

// What the API answers when it refuses.
export const ERROR = z.object({ error: z.string().describe("what's wrong") });

// What went wrong, as text: an error's message, or what was thrown if it isn't an error.
export function errorMessage(e: unknown): string {
    return e instanceof Error ? e.message : String(e);
}
