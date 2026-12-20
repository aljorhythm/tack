// The database an instance uses, from Vercel's VERCEL_ENV. Previews never use prod's name, even if
// given its MONGODB_URI (docs/adr/0003-previews-use-their-own-database.md).
export function databaseName(vercelEnv: string | undefined): string {
    return vercelEnv === "preview" ? "tack-preview" : "tack";
}
