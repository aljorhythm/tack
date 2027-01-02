import { hostedAs } from "../shared/hosted-as";

const PROD_HOST = "tagpin.app";

// The hosts sign-in answers at; requests to any other are refused. Prod has one address, its domain:
// not the one Railway may also give it.
export function allowedHosts(env: Record<string, string | undefined>): string[] {
    const named = env.RAILWAY_PUBLIC_DOMAIN ? [env.RAILWAY_PUBLIC_DOMAIN] : [];
    const served = hostedAs(env) === "production" ? [PROD_HOST] : named;
    return [...served, "localhost:*", "127.0.0.1:*"];
}
