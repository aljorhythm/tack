// What went wrong, as text: an error's message, or what was thrown if it isn't an error.
export function errorMessage(e: unknown): string {
    return e instanceof Error ? e.message : String(e);
}
