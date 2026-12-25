import "@testing-library/jest-dom";

const { TextEncoder, TextDecoder } = require("util");
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// jsdom has no fetch; a test in the node environment keeps Node's own fetch, Request and Response
if (typeof window !== "undefined") {
    require("jest-fetch-mock").enableMocks();
}

Object.assign(navigator, {
    clipboard: {
        writeText: () => {},
    },
});
