import type { APIResponse } from "@playwright/test";
import type * as z from "zod";

// A response's JSON, parsed with the schema it should match (clients parse it with the same one).
export async function jsonOf<S extends z.ZodType>(
    response: APIResponse,
    schema: S,
): Promise<z.output<S>> {
    return schema.parse(await response.json());
}
