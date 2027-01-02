const { versionEnv } = require("./version");

/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    env: versionEnv(),
    // Test-only: faker 10 is ESM-only, and next/jest leaves node_modules untransformed except
    // for these packages, so this lets Jest load it. The app never imports faker.
    transpilePackages: ["@faker-js/faker"],
    // Where an app that signs in by itself looks first (RFC 9728 and 8414; lib/identity/connected-app)
    async rewrites() {
        return [
            {
                source: "/.well-known/oauth-protected-resource",
                destination: "/api/oauth/protected-resource",
            },
            {
                source: "/.well-known/oauth-protected-resource/api/mcp",
                destination: "/api/oauth/protected-resource",
            },
            {
                source: "/.well-known/oauth-authorization-server",
                destination: "/api/oauth/server",
            },
            // Where an agent finds the skill for using tack (lib/docs/skill.ts)
            {
                source: "/.well-known/agent-skills/index.json",
                destination: "/api/skill/discovery",
            },
            {
                source: "/.well-known/agent-skills/tagpin/SKILL.md",
                destination: "/api/skill/tagpin",
            },
            // and where it was when the product was called tack, for agents that installed it then
            {
                source: "/.well-known/agent-skills/tack/SKILL.md",
                destination: "/api/skill/tagpin",
            },
            { source: "/api/skill/tack", destination: "/api/skill/tagpin" },
        ];
    },
    // On every page and API answer (api-tests/security-headers.spec.ts): no other site may show tack
    // in a frame, where it could trick a click; forms only post to tack; no <base> or plugins; no
    // guessing a file's type; other sites get only tack's origin as the referrer. Scripts aren't
    // limited here: Next's own inline scripts would need a nonce on every page.
    async headers() {
        return [
            {
                source: "/:path*",
                headers: [
                    {
                        key: "Content-Security-Policy",
                        value: "frame-ancestors 'none'; form-action 'self'; base-uri 'self'; object-src 'none'",
                    },
                    { key: "X-Frame-Options", value: "DENY" },
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                ],
            },
        ];
    },
};

module.exports = nextConfig;
