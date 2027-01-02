// jest.config.js
const nextJest = require("next/jest");

const createJestConfig = nextJest({
    // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
    dir: "./",
});

// Add any custom config to be passed to Jest
const customJestConfig = {
    // Add more setup options before each test is run
    // setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
    // if using TypeScript with a baseUrl set to the root directory then you need the below for alias' to work
    moduleDirectories: ["node_modules", "<rootDir>/"],
    testEnvironment: "jest-environment-jsdom",
    // jsdom picks bson's browser build, an ES module Jest can't load; the mongodb driver (6+)
    // needs its Node build. The same goes for bcrypt.
    moduleNameMapper: {
        "^bson$": require.resolve("bson"),
        "^@node-rs/bcrypt$": require.resolve("@node-rs/bcrypt"),
        "^better-auth(/.*)?$": "<rootDir>/test-helpers/better-auth-stub.ts",
    },
    modulePathIgnorePatterns: ["e2e-tests", "api-tests", "<rootDir>/.claude/"],
    setupFilesAfterEnv: ["./jest.setup.js"],
    // tagpin-coverage: measure every source file, not only the ones the tests load
    collectCoverageFrom: [
        "lib/**/*.{ts,tsx}",
        "components/**/*.{ts,tsx}",
        "pages/**/*.{ts,tsx}",
        "log.ts",
        // the Chrome extension's rules; its popup is run by e2e-tests/extension.spec.ts
        "extension/pin.js",
        "!**/*.test.{ts,tsx}",
        "!**/*.test.external.ts",
        "!lib/page-content/sites-data.ts", // data for the external tests
        "!**/*.d.ts",
        // Routes: Next serves them, and they only parse a request, call the user and shape the
        // response. The API and browser tests cover them; rules they need live in lib/.
        "!pages/**",
        // MongoDB persistence: the API tests run it against a real database (tagpin-e2e).
        "!lib/**/*-repository.ts",
        "!lib/shared/mongodb.ts",
        // Better Auth's setup and its login-link endpoint: the API tests run them against a real
        // database (tagpin-e2e)
        "!lib/identity/auth.ts",
    ],
    // tagpin-check runs with coverage: a change below 100% fails it, locally and in CI
    coverageThreshold: {
        global: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
    // the summary, the files below 100% (with their uncovered lines), and coverage/index.html
    coverageReporters: ["text-summary", ["text", { skipFull: true }], "html"],
};

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
module.exports = createJestConfig(customJestConfig);
