// What a search can say, with what it finds: shown at /docs and in the skill (skill.ts).
export const SEARCHES = [
    ["testing", "tagged testing"],
    ["testing react", "tagged both"],
    ["testing | react", "tagged either"],
    ["testing -later", "tagged testing, but not later"],
    ["(testing | react) -later", "grouped"],
    ["word:practical", "with it anywhere in the title, url or tags"],
    ["site:martinfowler.com", "from that site, or a subdomain of it"],
    ["saved:week", "saved in the last 7 days; saved:month is the last 30"],
    ["saved:2026-11", "saved that month; a year or a day works too"],
    ["saved:2026-10..2026-11-15", "saved between two dates; leave one out for before or after"],
    ["is:untagged", "with no tags"],
    ['word:"domain driven"', "with those words side by side"],
] as const;
