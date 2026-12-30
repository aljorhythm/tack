// Which commit is running and when it was built, baked into the build by next.config.js `env`.
// Railway names the commit it builds (Dockerfile), GitHub Actions the one it tests; elsewhere, git. The dev server shows "dev".
const { execSync } = require("child_process");

function gitHead() {
    try {
        return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] })
            .toString()
            .trim();
    } catch {
        return "";
    }
}

function resolveCommitSha(env, git) {
    if (env.NODE_ENV === "development") return "dev";
    return env.RAILWAY_GIT_COMMIT_SHA || env.GITHUB_SHA || git() || "";
}

function versionEnv() {
    return {
        TACK_COMMIT_SHA: resolveCommitSha(process.env, gitHead),
        TACK_BUILT_AT: new Date().toISOString(),
    };
}

module.exports = { resolveCommitSha, versionEnv };
