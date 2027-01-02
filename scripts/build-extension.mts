// Builds the Chrome extension into a folder Chrome can load: extension/'s files as they are, plus
// the site's own tags field (extension/tags-field.tsx) as tags-field.js and tags-field.css.
//
//   node scripts/build-extension.mts [folder]     default: dist/extension
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import config from "../tailwind.config.js";

const root = path.resolve(import.meta.dirname, "..");
const out = path.resolve(process.argv[2] ?? path.join(root, "dist/extension"));
const field = path.join(root, "extension/tags-field.tsx");

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const file of ["manifest.json", "popup.html", "popup.js", "pin.js", "style.css", "icons"]) {
    cpSync(path.join(root, "extension", file), path.join(out, file), { recursive: true });
}

await build({
    entryPoints: [field],
    outfile: path.join(out, "tags-field.js"),
    bundle: true,
    format: "esm",
    jsx: "automatic",
    minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "warning",
});

// only the classes the field uses, without Tailwind's reset: style.css is the popup's own
const { css } = await postcss([
    tailwindcss({
        ...config,
        content: [path.join(root, "components/pill-tags-input.tsx"), field],
        corePlugins: { preflight: false },
    }),
]).process("@tailwind base; @tailwind utilities;", { from: undefined });
writeFileSync(path.join(out, "tags-field.css"), css);

console.log(out);
