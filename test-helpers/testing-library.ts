import type { queries, RenderResult } from "@testing-library/react";

export type RenderedResult = RenderResult<typeof queries, HTMLElement, HTMLElement>;

// The element as the kind a test needs (an input, a link), or a failure that says it isn't one.
export function elementOf<T extends Element>(kind: abstract new () => T, element: unknown): T {
    if (!(element instanceof kind)) {
        throw new Error(`expected ${kind.name}, got ${String(element)}`);
    }
    return element;
}
