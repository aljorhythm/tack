// Runs once when a server instance starts, before it answers requests (Next.js instrumentation).
export async function register() {
    if (process.env.NEXT_RUNTIME === "nodejs" && process.env.MONGODB_URI) {
        const { database } = await import("./lib/shared/mongodb");
        const { moveLegacyAccounts } = await import("./lib/accounts/legacy-account-repository");
        await moveLegacyAccounts(database());
    }
}
