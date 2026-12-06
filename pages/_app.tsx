import "../styles/globals.css";
import type { AppProps } from "next/app";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import Layout from "../components/layout";
import Head from "next/head";
import { CookiesProvider } from "react-cookie";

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

function MyApp({ Component, pageProps }: AppProps) {
    return (
        <CookiesProvider>
            <div className={`${plexSans.variable} ${plexMono.variable} font-sans`}>
                <Layout>
                    <Head>
                        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
                        <link rel="icon" href="/favicon.ico" sizes="any" />
                        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
                    </Head>
                    <Component {...pageProps} />
                </Layout>
            </div>
        </CookiesProvider>
    );
}

export default MyApp;
