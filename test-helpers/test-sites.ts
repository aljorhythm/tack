// Pages for tests to tack, served by the app itself from public/test-sites/. The server fetches
// their title and text from its own host, so tests never depend on the internet.
const host = (process.env.TEST_HOST || "").replace(/\/$/, "");

export type TestSite = { url: string; title: string; text: string; tags: string[] };

export const testSites: [one: TestSite, two: TestSite, three: TestSite] = [
    {
        url: `${host}/test-sites/one.html`,
        title: "One",
        text: "This is the text of one.html",
        tags: ["one"],
    },
    { url: `${host}/test-sites/two.html`, title: "Two", text: "", tags: ["two"] },
    {
        url: `${host}/test-sites/three.html`,
        title: "Three",
        text: "This is the text of three.html",
        tags: ["three"],
    },
];

export default testSites;
