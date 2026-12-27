import type { RefObject } from "react";

// The text in a field; "" while the field isn't on the page.
export function typedIn(field: RefObject<HTMLInputElement | null>): string {
    return field.current?.value ?? "";
}
