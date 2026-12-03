import nextVitals from "eslint-config-next/core-web-vitals";
import tsPlugin from "@typescript-eslint/eslint-plugin";

const config = [
    ...nextVitals,
    {
        // Type-only imports must be `import type`: Turbopack can't load a .d.ts at runtime.
        files: ["**/*.ts", "**/*.tsx"],
        plugins: { "@typescript-eslint": tsPlugin },
        rules: {
            "@typescript-eslint/consistent-type-imports": [
                "error",
                { fixStyle: "separate-type-imports" },
            ],
            "@typescript-eslint/no-import-type-side-effects": "error",
        },
    },
    {
        ignores: [
            ".next/",
            "node_modules/",
            ".claude/",
            "test-results/",
            "playwright-report/",
            "coverage/",
            ".dev-db/",
            "next-env.d.ts",
        ],
    },
];

export default config;
