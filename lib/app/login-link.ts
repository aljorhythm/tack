import { findAccountById } from "../accounts/account-repository";
import { findLoginCodeUser } from "../identity/login-link-repository";

// "Log in on another device": joins identity (codes) with accounts (who the code is for). Using a
// code starts a session: lib/identity/auth.ts.

async function usernameOf(userId: string | null): Promise<string | null> {
    if (!userId) {
        return null;
    }
    return (await findAccountById(userId))?.username ?? null;
}

// Who a login link would sign in as, leaving its code usable: null if unknown, used or expired.
export async function loginLinkUsername(code: string): Promise<string | null> {
    return usernameOf(await findLoginCodeUser(code));
}
