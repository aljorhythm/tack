import nextVitals from "eslint-config-next/core-web-vitals";
import tsPlugin from "@typescript-eslint/eslint-plugin";

const config = [
    ...nextVitals,
    {
        // Type-only imports must be `import type`: Turbopack can't load a .d.ts at runtime.
        // No type assertions: parse outside data or narrow it instead (`as const` is allowed).
        // No unsafe `any` (type-aware): `response.json()` and `JSON.parse` go through a Zod schema.
        files: ["**/*.ts", "**/*.tsx"],
        plugins: { "@typescript-eslint": tsPlugin },
        languageOptions: {
            parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
        },
        rules: {
            "@typescript-eslint/consistent-type-imports": [
                "error",
                { fixStyle: "separate-type-imports" },
            ],
            "@typescript-eslint/no-import-type-side-effects": "error",
            "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
            "@typescript-eslint/no-unsafe-assignment": "error",
            "@typescript-eslint/no-unsafe-return": "error",
            "@typescript-eslint/no-unsafe-argument": "error",
            "@typescript-eslint/no-unsafe-member-access": "error",
            "@typescript-eslint/no-unsafe-call": "error",
            "@typescript-eslint/no-explicit-any": "error",
            "@typescript-eslint/no-non-null-assertion": "error",
            "@typescript-eslint/switch-exhaustiveness-check": "error",
            "@typescript-eslint/no-floating-promises": "error",
            "@typescript-eslint/no-misused-promises": "error",
        },
    },
    {
        ignores: [
            ".next/",
            "dist/",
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
