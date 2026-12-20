import Head from "next/head";
import Demo, { DemoLayout } from "../components/demo";
import type { PageWithLayout } from "./_app";

// Built once, as a static page: it needs no account, server or database.
const DemoPage: PageWithLayout = () => (
    <>
        <Head>
            <title>tack demo: save links with tags</title>
        </Head>
        <Demo />
    </>
);
DemoPage.Layout = DemoLayout;

export default DemoPage;
