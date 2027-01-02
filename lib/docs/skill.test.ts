/**
 * @jest-environment node
 */
import { createHash } from "crypto";
import { API_URL, ENDPOINTS } from "./api";
import { SEARCHES } from "./searches";
import { SKILL, SKILL_DESCRIPTION, skillIndex } from "./skill";
import { SCOPES } from "../identity/api-key";
import { present } from "../../test-helpers/present";

describe("the skill", () => {
    test("starts with its name and description, as skills do", () => {
        expect(
            SKILL.startsWith(`---\nname: tagpin\ndescription: ${SKILL_DESCRIPTION}\n---\n`),
        ).toBe(true);
        // what the standard allows, on one line of YAML that needs no quotes
        expect(SKILL_DESCRIPTION.length).toBeLessThanOrEqual(1024);
        expect(SKILL_DESCRIPTION).not.toMatch(/: |\n| #/);
    });

    test("calls only endpoints tack has, with the method and scope they take", () => {
        const rows = [...SKILL.matchAll(/^\| .* \| `(\w+) (\/api\/\S+)` \| `(\S+)` \|/gm)];
        expect(rows.length).toBeGreaterThan(0);
        for (const [, method, path, scope] of rows) {
            const endpoint = ENDPOINTS.find((one) => one.method === method && one.path === path);
            expect(present(endpoint).needs).toEqual(scope);
        }
        const paths = ENDPOINTS.map(({ path }) => path);
        for (const [, path] of SKILL.matchAll(/\$TACK(\/api\/[\w/$-]+)/g)) {
            expect(paths).toContain(present(path).replace("$ID", "{id}"));
        }
    });

    test("names only scopes tack has, and explains every search", () => {
        for (const [scope] of SKILL.matchAll(/\b(tacks|keys):\w+/g)) {
            expect(SCOPES).toContain(scope);
        }
        for (const [search, finds] of SEARCHES) {
            expect(SKILL).toContain(`- \`${search}\`: ${finds}`);
        }
    });
});

test("the index lists the skill with where it is and its checksum", () => {
    const sha256 = createHash("sha256").update(SKILL).digest("hex");
    expect(skillIndex()).toEqual({
        $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
        skills: [
            {
                name: "tagpin",
                type: "skill-md",
                description: SKILL_DESCRIPTION,
                url: "/.well-known/agent-skills/tagpin/SKILL.md",
                digest: `sha256:${sha256}`,
            },
        ],
    });
    expect(SKILL).toContain(API_URL);
});
