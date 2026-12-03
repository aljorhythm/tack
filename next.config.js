const { versionEnv } = require("./version");

/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    env: versionEnv(),
    // Test-only: faker 10 is ESM-only, and next/jest leaves node_modules untransformed except
    // for these packages, so this lets Jest load it. The app never imports faker.
    transpilePackages: ["@faker-js/faker"],
};

module.exports = nextConfig;
