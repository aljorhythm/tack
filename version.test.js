const { resolveCommitSha } = require("./version");

const git = () => "git-head";

describe("resolveCommitSha()", () => {
    test("is dev in the dev server", () => {
        expect(resolveCommitSha({ NODE_ENV: "development", GITHUB_SHA: "gh" }, git)).toBe("dev");
    });

    test("prefers Vercel's sha, then GitHub Actions', then git", () => {
        expect(resolveCommitSha({ VERCEL_GIT_COMMIT_SHA: "vercel", GITHUB_SHA: "gh" }, git)).toBe(
            "vercel",
        );
        expect(resolveCommitSha({ VERCEL_GIT_COMMIT_SHA: "", GITHUB_SHA: "gh" }, git)).toBe("gh");
        expect(resolveCommitSha({}, git)).toBe("git-head");
    });

    test("is empty when nothing knows the sha", () => {
        expect(resolveCommitSha({}, () => "")).toBe("");
    });
});
