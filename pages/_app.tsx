import "../styles/globals.css";
import type { NextPage } from "next";
import type { AppProps } from "next/app";
import type { ReactNode } from "react";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { PageErrorBoundary } from "../components/error-boundary";
import Layout from "../components/layout";
import Head from "next/head";

// The dense theme's type: IBM Plex Sans for text, Plex Mono for urls, tags and code-like bits.
const plexSans = IBM_Plex_Sans({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700"],
    variable: "--font-sans",
});
const plexMono = IBM_Plex_Mono({
    subsets: ["latin"],
    weight: ["400", "500"],
    variable: "--font-mono",
});

// A page can bring its own layout (/demo does: its navbar works on the demo's tacks)
export type PageWithLayout<P = {}> = NextPage<P> & {
    Layout?: (props: { children: ReactNode }) => ReactNode;
};

function MyApp({
    Component,
    pageProps,
    router,
}: Omit<AppProps, "Component"> & { Component: PageWithLayout<any> }) {
    const PageLayout = Component.Layout ?? Layout;
    return (
        <div className={`${plexSans.variable} ${plexMono.variable} font-sans`}>
            <PageLayout>
                <Head>
                    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
                    <link rel="icon" href="/favicon.ico" sizes="any" />
                    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
                </Head>
                {/* a drawing error says what failed, not a blank app; another page draws again */}
                <PageErrorBoundary retry={router.asPath}>
                    <Component {...pageProps} />
                </PageErrorBoundary>
            </PageLayout>
        </div>
    );
}

export default MyApp;
