// Railway runs this in each new build, with prod's settings, before the build takes over from the
// one that's live (the service's pre-deploy command, docs/railway.md): it starts the app beside
// itself and checks it (check-deployment.mts). A failure stops the deploy, and prod stays as it was.
//
//   node scripts/pre-deploy.mts
import { spawn, spawnSync } from "node:child_process";

const port = "3999"; // nothing outside this container reaches it
const env = process.env;

const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", port], {
    stdio: "inherit",
});

const args = ["scripts/check-deployment.mts", `http://localhost:${port}`, "--wait", "60"];
// as lib/shared/hosted-as.ts and database-name.ts decide it
args.push("--database", env.RAILWAY_ENVIRONMENT_NAME === "production" ? "tack" : "tack-preview");
if (env.RAILWAY_GIT_COMMIT_SHA) args.push("--sha", env.RAILWAY_GIT_COMMIT_SHA);
if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) args.push("--google");

const check = spawnSync(process.execPath, args, { stdio: "inherit" });
app.kill();
process.exit(check.status ?? 1);
