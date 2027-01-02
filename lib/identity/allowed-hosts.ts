import { hostedAs } from "../shared/hosted-as";

// Prod's two addresses: its domain, and the one Railway gave it, which connected apps and API
// clients added before the domain still use. Written out because Railway names only one of them.
const PROD_HOSTS = ["tagpin.app", "tack-production.up.railway.app"];

// The hosts sign-in answers at; requests to any other are refused.
export function allowedHosts(env: Record<string, string | undefined>): string[] {
    const named = env.RAILWAY_PUBLIC_DOMAIN ? [env.RAILWAY_PUBLIC_DOMAIN] : [];
    const served = hostedAs(env) === "production" ? [...PROD_HOSTS, ...named] : named;
    return [...new Set([...served, "localhost:*", "127.0.0.1:*"])];
}
