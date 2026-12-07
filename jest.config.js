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
    modulePathIgnorePatterns: ["e2e-tests", "api-tests", "<rootDir>/.claude/"],
    setupFilesAfterEnv: ["./jest.setup.js"],
    // tack-coverage: measure every source file, not only the ones the tests load
    collectCoverageFrom: [
        "lib/**/*.{ts,tsx}",
        "components/**/*.{ts,tsx}",
        "pages/**/*.{ts,tsx}",
        "log.ts",
        "!**/*.test.{ts,tsx}",
        "!**/*.test.external.ts",
        "!lib/page-content/sites-data.ts", // data for the external tests
        "!**/*.d.ts",
    ],
    coverageReporters: ["text-summary", "text", "html"],
};

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
module.exports = createJestConfig(customJestConfig);
