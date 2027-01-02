import type { GetServerSideProps } from "next";
import Head from "next/head";
import ConnectApp from "../../components/connect-app";
import type { ConnectAppProps } from "../../components/connect-app";
import { findUserById } from "../../lib/app/user";
import {
    OAuthRefusedError,
    SendBackError,
    parseAuthorizationRequest,
    placeOf,
} from "../../lib/identity/connected-app";
import { ownOrigin } from "../../lib/web/own-origin";
import { getSessionUser } from "../../lib/web/request";
import { authorizePath, withNext } from "../../lib/web/return-path";

type Props = { asks: ConnectAppProps } | { refused: string };

// Where an app that signs in by itself (claude.ai) sends a person: they log in if they aren't, then
// say whether it may use tack as them.
export default function Authorize(props: Props) {
    return (
        <>
            <Head>
                <title>Connect an app · tagpin</title>
            </Head>
            {"asks" in props ? <ConnectApp {...props.asks} /> : <Refused why={props.refused} />}
        </>
    );
}

function Refused({ why }: { why: string }) {
    return (
        <div className="mx-auto w-full max-w-sm px-4 py-10">
            <h1 className="text-lg font-semibold text-zinc-900">
                This app can&apos;t be connected
            </h1>
            <p className="mt-2 text-sm text-zinc-500">
                What it sent isn&apos;t right: {why}. Start again from the app.
            </p>
        </div>
    );
}

export const getServerSideProps: GetServerSideProps<Props> = async ({ req, res, query }) => {
    res.setHeader("Cache-Control", "no-store");
    let asked;
    try {
        asked = parseAuthorizationRequest(query, ownOrigin(req.headers) ?? "");
    } catch (e) {
        if (e instanceof SendBackError) {
            return { redirect: { destination: e.backTo, permanent: false } };
        }
        if (e instanceof OAuthRefusedError) {
            res.statusCode = 400;
            return { props: { refused: e.message } };
        }
        throw e;
    }
    const here = authorizePath(query);
    const user = (await getSessionUser(req, findUserById))?.toObject();
    if (!user || user.usernamePending) {
        const page = user ? "/login/username" : "/login";
        return { redirect: { destination: withNext(page, here), permanent: false } };
    }
    return {
        props: {
            asks: {
                app: asked.app.name,
                place: placeOf(asked.redirectUri),
                scopes: asked.scopes,
                username: user.username,
                request: Object.fromEntries(new URLSearchParams(here.split("?")[1])),
            },
        },
    };
};
