// Runs once when a server instance starts, before it answers requests (Next.js instrumentation).
export async function register() {
    if (process.env.NEXT_RUNTIME === "nodejs" && process.env.MONGODB_URI) {
        const { database } = await import("./lib/shared/mongodb");
        const { createAccountIndexes } = await import("./lib/accounts/account-repository");
        const { moveLegacyAccounts } = await import("./lib/accounts/legacy-account-repository");
        const { createTackIndexes } = await import("./lib/tacks/tack-repository");
        // indexes first: they stop the move's lowercased emails from colliding with another account
        await createAccountIndexes(database());
        await moveLegacyAccounts(database());
        await createTackIndexes(database());
    }
}
