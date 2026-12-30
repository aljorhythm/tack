// Where this server runs, from the name Railway gives the environment. Only `production` is prod:
// any other environment there, such as one Railway makes for a pull request with prod's settings
// copied in, is a preview.
export type HostedAs = "production" | "preview" | "local";

export function hostedAs(env: Record<string, string | undefined> = process.env): HostedAs {
    const name = env.RAILWAY_ENVIRONMENT_NAME;
    if (!name) {
        return "local";
    }
    return name === "production" ? "production" : "preview";
}
