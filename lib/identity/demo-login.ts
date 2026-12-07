// Local exploring only: /api/local/demo-login signs the browser in as the demo user. Allowed only
// when scripts/with-dev-db.mjs started its own throwaway database (TACK_DEV_LOGIN=1), never on Vercel.
export const DEMO_EMAIL = "demo@example.com";

export function devLoginEnabled(env: Record<string, string | undefined>): boolean {
    return env.TACK_DEV_LOGIN === "1" && !env.VERCEL;
}
