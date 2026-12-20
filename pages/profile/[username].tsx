import type { NextPage } from "next";
import { useRouter } from "next/router";
import type { ChangeEvent } from "react";
import { FaDownload, FaUpload } from "react-icons/fa";
import ProfileView, { profileAction } from "../../components/profile-view";
import { hasSearch } from "../../components/tag-sidebar";
import { countTags } from "../../lib/tacks/tags";
import { useToast } from "../../components/toast";
import api from "../../lib/client/api";
import NotLoggedInUserClass from "../../lib/app/visitor";
import type { Tack } from "../../lib/tacks/tack";
import { findUserById } from "../../lib/app/user";
import type { UserType } from "../../lib/accounts/account";
import type { PopularTag } from "../../lib/tacks/tack";
import type { TackServerSidePropsContext } from "../../lib/web/request";
import { getTackServerSideProps } from "../../lib/web/request";
import { getFirstParamValue } from "../../lib/web/params";

type Props = {
    user: UserType;
    tacks: Tack[];
    key: string | null;
    query: string | null;
    tags: PopularTag[];
    total: number;
    isOwner: boolean;
    // someone is signed in (the owner or not): they can read a tack's text
    isSignedIn: boolean;
};

// Your own profile's buttons: download all your tacks, and import a downloaded file.
function ExportAndImport() {
    const [toast] = useToast();
    const router = useRouter();
    async function importFile(event: ChangeEvent<HTMLInputElement>) {
        const input = event.target;
        const file = input.files?.[0];
        if (!file) {
            return;
        }
        try {
            const { imported, skipped } = await api.importTacks(JSON.parse(await file.text()));
            toast(
                `imported ${imported} tacks` + (skipped ? `, ${skipped} already there` : ""),
                3000,
            );
            router.replace(router.asPath);
        } catch (e) {
            toast(`import failed: ${(e as Error).message}`, 5000);
        } finally {
            input.value = "";
        }
    }

    return (
        <>
            <a
                className={profileAction("export-tacks")}
                href="/api/user/export"
                download
                title="download all my tacks"
                aria-label="download all my tacks"
            >
                <FaDownload />
            </a>
            <label
                className={profileAction("import-tacks")}
                title="import tacks from a downloaded file"
                aria-label="import tacks from a downloaded file"
            >
                <FaUpload />
                <input
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={importFile}
                />
            </label>
        </>
    );
}

const Profile: NextPage<Props> = ({
    user,
    tacks,
    query,
    tags,
    total,
    isOwner,
    isSignedIn,
}: Props) => (
    <ProfileView
        username={user.username}
        tacks={tacks}
        query={query}
        tags={tags}
        total={total}
        canEdit={isOwner}
        canReadText={isSignedIn}
        ownerActions={isOwner ? <ExportAndImport /> : null}
    />
);

export const getServerSideProps = getTackServerSideProps(
    async (context: TackServerSidePropsContext) => {
        const username = getFirstParamValue(context.params, "username");

        const profileUser: UserType = await (async function (): Promise<UserType> {
            if (!username) {
                throw "username not specified";
            }
            if (context.user) {
                const retrievedUser = await context.user?.getUserByUsername(username);
                if (!retrievedUser) {
                    throw { user_not_found: username };
                }
                return retrievedUser.toObject();
            }
            const retrievedUser = await context.notLoggedInUser?.getUserByUsername(username);
            if (!retrievedUser) {
                throw { user_not_found: username };
            }
            return retrievedUser.toObject();
        })();

        const query = getFirstParamValue(context.query, "query");

        const tacks = await (async function (): Promise<Tack[]> {
            if (!username) {
                throw "username not specified";
            }
            if (context.user) {
                return await context.user.getTacksByUserId(profileUser.id, query);
            }
            return context.notLoggedInUser!.getTacksByUserId(profileUser.id, query);
        })();
        // the tack count, and the tags of the tacks found (all of them without a query), readable by
        // anyone like the profile itself
        const reader = context.user ?? context.notLoggedInUser!;
        const [tags, total] = await Promise.all([
            hasSearch(query) ? countTags(tacks) : reader.getTagCountsByUserId(profileUser.id),
            reader.countTacksByUserId(profileUser.id),
        ]);
        const isOwner = context.user?.toObject().id === profileUser.id;
        const props: Props = {
            user: profileUser,
            tacks,
            key: query,
            query,
            tags,
            total,
            isOwner,
            isSignedIn: Boolean(context.user),
        };
        return { props };
    },
    findUserById,
    NotLoggedInUserClass,
);

export default Profile;
