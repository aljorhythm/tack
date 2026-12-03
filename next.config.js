const { versionEnv } = require("./version");

/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    env: versionEnv(),
};

module.exports = nextConfig;
