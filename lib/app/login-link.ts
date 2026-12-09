import { findAccountById } from "../accounts/account-repository";
import { consumeLoginCode, findLoginCodeUser } from "../identity/login-link-repository";
import { generateAccessToken } from "../identity/token";

// "Log in on another device": joins identity (codes, tokens) with accounts (who the code is for).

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

// Uses up a login link's code: the token and username it signs in as, or null if the code is
// unknown, used or expired (or its account is gone).
export async function signInWithLoginCode(
    code: string,
): Promise<{ token: string; username: string } | null> {
    const userId = await consumeLoginCode(code);
    const username = await usernameOf(userId);
    if (!userId || !username) {
        return null;
    }
    return { token: await generateAccessToken(userId), username };
}
