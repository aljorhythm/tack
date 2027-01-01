// The email of tack's admin, the one account that may open /admin: the setting ADMIN_EMAIL, in
// lowercase as emails are stored. Without it there's no admin.
export function adminEmail(env: Record<string, string | undefined> = process.env): string | null {
    return env.ADMIN_EMAIL?.trim().toLowerCase() || null;
}
