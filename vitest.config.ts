import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { defineConfig } from "vitest/config";

// Modules kept under vendor/ resolve by their folder name, the way tsconfig.json's `paths` says,
// so a test can import one without anything being installed.
const vendor = resolve(import.meta.dirname, "vendor");

export default defineConfig({
  plugins: [
    {
      name: "vendored-modules",
      resolveId(source) {
        if (source.startsWith(".") || source.startsWith("/")) return null;
        const entry = resolve(vendor, source, "index.ts");
        return existsSync(entry) ? entry : null;
      },
    },
  ],
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
