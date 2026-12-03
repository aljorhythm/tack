import type { NextPage } from "next";
import { useRouter } from "next/router";
import type { ChangeEvent } from "react";
import { FaCopy, FaDownload, FaUpload } from "react-icons/fa";
import TacksList from "../../components/tacks-list";
import { useToast, GlobalToast } from "../../components/toast";
import api from "../api/client";
import NotLoggedInUserClass from "../api/notLoggedInUser/notLoggedInUser";
import type { Tack } from "../api/tack/types";
import { findUserById } from "../api/user/persistence";
import type { UserType } from "../api/user/types";
import type { TackServerSidePropsContext } from "../request";
import { getFirstParamValue, getTackServerSideProps } from "../request";

type Props = { user: UserType; tacks: Tack[]; key: string | null; isOwner: boolean };

const Profile: NextPage<Props> = ({ user, tacks, isOwner }: Props) => {
    const [toast] = useToast();
    const router = useRouter();
    async function copyToClipboard() {
        await navigator.clipboard.writeText(
            tacks
                .map((t) => {
                    return `${t.title}\n${t.url}`;
                })
                .join("\n\n"),
        );

        toast("copied to clipboard", 600);
    }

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

    const actionClass = "h-fit p-2 hover:cursor-pointer hover:border-b-2 border-slate-500";

    function tagOnClick(tag: string) {
        router.push({
            pathname: `/profile/${user.username}`,
            query: {
                query: tag,
            },
        });
    }

    return (
        <div className="flex flex-col w-full items-center">
            <div className="flex flex-row flex-wrap w-8/12 lg:w-7/12">
                <div className="w-full">@{user?.username}</div>

                <div className="flex lg:w-2/12 ">
                    <div className={actionClass}>
                        <FaCopy className="copy-to-clipboard" onClick={copyToClipboard} />
                    </div>
                    {isOwner ? (
                        <>
                            <a
                                className={`export-tacks ${actionClass}`}
                                href="/api/user/export"
                                download
                                title="download all my tacks"
                                aria-label="download all my tacks"
                            >
                                <FaDownload />
                            </a>
                            <label
                                className={`import-tacks ${actionClass}`}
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
                    ) : (
                        <></>
                    )}
                </div>
                <div className="lg:w-10/12">
                    <TacksList tagOnClick={tagOnClick} tacks={tacks} />
                </div>
            </div>
        </div>
    );
};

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
        const isOwner = context.user?.toObject().id === profileUser.id;
        const props: Props = { user: profileUser, tacks, key: query, isOwner };
        return { props };
    },
    findUserById,
    NotLoggedInUserClass,
);

export default Profile;
