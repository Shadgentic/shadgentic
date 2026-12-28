import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated Radix components (packages/upstream/scripts/radix.ts); the website doesn't install radix-ui.
    "registry/**",
    // Vendored from the AI Elements registry; kept as shipped so updates stay diffable.
    "src/components/ai-elements/**",
  ]),
  // Upstream shadcn/ui Carousel (locked, installed unmodified): its effect syncs Embla's scroll state.
  {
    files: ["src/components/ui/carousel.tsx"],
    rules: { "react-hooks/set-state-in-effect": "off" },
  },
  // Upstream shadcn/ui use-mobile hook (Sidebar's registry dependency, locked, installed unmodified):
  // its effect sets the measured state after mounting.
  {
    files: ["src/hooks/use-mobile.ts"],
    rules: { "react-hooks/set-state-in-effect": "off" },
  },
]);

export default eslintConfig;
