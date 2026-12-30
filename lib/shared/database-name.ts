import type { HostedAs } from "./hosted-as";

// The database an instance uses. Previews never use prod's name, even if given its MONGODB_URI
// (docs/adr/0003-previews-use-their-own-database.md).
export function databaseName(hosted: HostedAs): string {
    return hosted === "preview" ? "tack-preview" : "tack";
}
