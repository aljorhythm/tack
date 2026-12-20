import type { NextApiResponse } from "next";
import type * as z from "zod";

// A request's body or parameters as the schema that documents them describes (lib/docs/api.ts), or
// null after answering a 400 that says what's wrong. Fields the schema doesn't know are dropped.
export function checked<T>(
    res: Pick<NextApiResponse, "status">,
    schema: z.ZodType<T>,
    value: unknown,
): T | null {
    const result = schema.safeParse(value);
    if (result.success) {
        return result.data;
    }
    const [{ path, message }] = result.error.issues;
    const error = path.length > 0 ? `${path.join(".")}: ${message}` : "send a JSON object";
    res.status(400).json({ error });
    return null;
}
