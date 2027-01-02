import "../styles/globals.css";
import type { AppProps } from "next/app";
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

function MyApp({ Component, pageProps, router }: AppProps) {
    return (
        <div className={`${plexSans.variable} ${plexMono.variable} font-sans`}>
            <Layout>
                <Head>
                    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
                    <link rel="icon" href="/favicon.ico" sizes="any" />
                    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
                    {/* what tack is, and where agents find its API and docs; a page can say more */}
                    <meta
                        name="description"
                        content="tagpin saves links with tags: pin a url with a few tags, find links again by their tags, and keep your data."
                        key="description"
                    />
                    <link rel="service-desc" href="/api/openapi" type="application/json" />
                    <link rel="help" href="/docs" />
                    <link rel="alternate" href="/llms.txt" type="text/plain" title="llms.txt" />
                </Head>
                {/* a drawing error says what failed, not a blank app; another page draws again */}
                <PageErrorBoundary retry={router.asPath}>
                    <Component {...pageProps} />
                </PageErrorBoundary>
            </Layout>
        </div>
    );
}

export default MyApp;
