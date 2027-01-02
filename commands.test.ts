/** @jest-environment node */
import { execFileSync } from "node:child_process";

// commands.sh as a shell sees it once sourced
const sourced = (script: string) =>
    execFileSync("bash", ["-c", `. ./commands.sh && ${script}`], { encoding: "utf8" });
const commands = (prefix: string) =>
    sourced("declare -F")
        .split("\n")
        .map((line) => line.replace("declare -f ", ""))
        .filter((name) => name.startsWith(`${prefix}-`))
        .map((name) => name.slice(prefix.length + 1))
        .sort();

describe("commands.sh", () => {
    it("names its commands tagpin-*, and tagpin-help lists them", () => {
        const names = commands("tagpin");
        expect(names).toEqual(expect.arrayContaining(["check", "e2e", "install", "todo"]));
        const help = sourced("tagpin-help");
        for (const name of names.filter((n) => n !== "help")) {
            expect(help).toContain(`tagpin-${name}`);
        }
    });

    it("still answers to each command's old name, with its arguments", () => {
        expect(commands("tack")).toEqual(commands("tagpin"));
        expect(sourced("tack-help")).toBe(sourced("tagpin-help"));
        expect(sourced(`tagpin-todo() { printf '[%s]' "$@"; }; tack-todo "two words" x`)).toBe(
            "[two words][x]",
        );
    });
});
