import Link from "next/link";

const link =
    "font-medium text-orange-800 underline underline-offset-2 hover:text-orange-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500";

// What a profile shows in place of its list: a search found nothing, or nothing is saved yet.
export default function NoTacks({
    username,
    total,
    isOwner,
}: {
    username: string;
    // every tack of the profile, not only those the search found
    total: number;
    isOwner: boolean;
}) {
    if (total > 0) {
        return (
            <div className="py-10 text-center text-sm text-zinc-600">
                <p role="status">No tacks match this search.</p>
                <Link href={`/profile/${username}`} className={`mt-2 inline-block py-2 ${link}`}>
                    {total === 1 ? "Show the 1 tack" : `Show all ${total} tacks`}
                </Link>
            </div>
        );
    }
    if (!isOwner) {
        return (
            <p className="py-10 text-center text-sm text-zinc-600">
                @{username} hasn&apos;t tacked a link yet.
            </p>
        );
    }
    return (
        <div className="mx-auto max-w-sm py-10 text-center text-sm leading-relaxed text-zinc-600">
            <h2 className="text-base font-semibold text-zinc-900">No tacks yet</h2>
            <p className="mt-2">
                Paste a url into the field at the top, type its tags with a space after each, and
                press Enter.
            </p>
            <Link href="/docs#tacking" className={`mt-2 inline-block py-2 ${link}`}>
                How tacking works
            </Link>
        </div>
    );
}
