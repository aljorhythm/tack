import { canPin, loggedOut, pin, SERVER } from "./pin.js";
import { tagsField } from "./tags-field.js"; // built from tags-field.tsx

const $ = (id) => document.getElementById(id);
const show = (id) => {
    for (const part of ["logged-out", "no-page", "pin", "pinned"]) {
        $(part).hidden = part !== id;
    }
};
const send = (url, init) => fetch(url, init);

const field = tagsField($("tags"), () => $("pin").requestSubmit());

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

$("log-in").href = `${SERVER}/login`;
for (const link of document.querySelectorAll(".see")) {
    link.href = SERVER;
}

$("pin").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("pin").querySelector("[type=submit]");
    button.disabled = true;
    $("refused").hidden = true;
    const result = await pin({ url: tab.url, tags: field.tags() }, send);
    button.disabled = false;
    if (result.pinned) {
        show("pinned");
        // after it shows, so that a screen reader announces it
        $("pinned").querySelector("[role=status]").textContent = "Pinned";
    } else if (result.loggedOut) {
        show("logged-out");
    } else {
        $("refused").textContent = result.why;
        $("refused").hidden = false;
    }
});

if (!canPin(tab?.url)) {
    show("no-page");
} else {
    $("title").textContent = tab.title || tab.url;
    $("url").textContent = tab.url;
    show("pin");
    field.focus();
    // asked while the form already shows, so that it opens at once
    if (await loggedOut(send)) {
        show("logged-out");
    }
}
