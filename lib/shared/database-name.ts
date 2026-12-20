// The database an instance uses, from Vercel's VERCEL_ENV. Previews share prod's cluster but not its
// database (docs/adr/0003-previews-use-their-own-database.md).
export function databaseName(vercelEnv: string | undefined): string {
    return vercelEnv === "preview" ? "tack-preview" : "tack";
}
