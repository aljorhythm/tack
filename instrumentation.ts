// Runs once when a server instance starts, before it answers requests (Next.js instrumentation).
export async function register() {
    if (process.env.NEXT_RUNTIME === "nodejs" && process.env.MONGODB_URI) {
        const { database } = await import("./lib/shared/mongodb");
        const { createAccountIndexes } = await import("./lib/accounts/account-repository");
        const { moveLegacyAccounts } = await import("./lib/accounts/legacy-account-repository");
        const { createTackIndexes } = await import("./lib/tacks/tack-repository");
        const { keepRetryingTitles } = await import("./lib/app/title-retries");
        // indexes first: they stop the move's lowercased emails from colliding with another account
        await createAccountIndexes(database());
        await moveLegacyAccounts(database());
        await createTackIndexes(database());
        // the tests set both: a shorter wait, and their pages are on this machine
        const { TITLE_RETRY_SECONDS, TITLE_RETRY_OWN_ORIGIN } = process.env;
        keepRetryingTitles(Number(TITLE_RETRY_SECONDS ?? 60) * 1000, TITLE_RETRY_OWN_ORIGIN);
    }
}
