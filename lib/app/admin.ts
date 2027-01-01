import type { GetServerSidePropsResult } from "next";
import { hasVerifiedEmail } from "../accounts/account-repository";
import { adminEmail } from "../identity/admin";
import type { User } from "./types";

type SignedIn = Pick<User, "toObject"> | null | undefined;

// Whether this is tack's admin: the account with the admin's email, once Google has verified it. A
// password sign-up checks no email, so the address alone proves nothing.
export async function isAdmin(user: SignedIn): Promise<boolean> {
    const account = user?.toObject();
    if (!account || account.email !== adminEmail()) {
        return false;
    }
    return await hasVerifiedEmail(account.id);
}

// An admin page for whoever asks: logged out, it leads to login; for anyone but the admin it isn't
// there, and nothing is read for it.
export async function adminPage<Props>(
    user: SignedIn,
    props: () => Promise<Props>,
): Promise<GetServerSidePropsResult<Props>> {
    if (!user) {
        return { redirect: { destination: "/login", permanent: false } };
    }
    return (await isAdmin(user)) ? { props: await props() } : { notFound: true };
}
