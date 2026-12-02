const { versionEnv } = require("./version");

/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    swcMinify: true,
    env: versionEnv(),
};

module.exports = nextConfig;
