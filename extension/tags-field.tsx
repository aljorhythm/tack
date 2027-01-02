import { createRef } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import PillTagsInput, { withPending } from "../components/pill-tags-input";
import { typedIn } from "../components/typed-in";

// The site's own tags field in the popup, so that tags are typed in both the same way. Enter submits.
export function tagsField(element: HTMLElement, submit: () => void) {
    const root = createRoot(element);
    const input = createRef<HTMLInputElement>();
    let pills: string[] = [];
    function draw() {
        root.render(
            <PillTagsInput
                tone="light"
                value={pills}
                onValueChange={(tags) => {
                    pills = tags;
                    draw();
                }}
                placeholder="tags"
                label="Tags"
                inputRef={input}
                onInputKeyDown={(event) => {
                    if (event.key === "Enter") {
                        event.preventDefault();
                        submit();
                    }
                }}
            />,
        );
    }
    flushSync(draw);
    return {
        // a tag still being typed counts too
        tags: () => withPending(pills, typedIn(input)).join(" "),
        focus: () => input.current?.focus(),
    };
}
