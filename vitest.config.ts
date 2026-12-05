import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const srcDir = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": srcDir,
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**", "coverage/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      reportsDirectory: "./coverage",
      skipFull: false,
      include: [
        "src/app/utils/formatRupiah.ts",
        "src/app/utils/greetingTime.ts",
        "src/app/utils/getcategory.ts",
        "src/app/utils/dashboardStats.ts",
        "src/hooks/useProductFilter.ts",
        "src/hooks/useProductOperations.ts",
        "src/hooks/useNewsOperations.ts",
        "src/hooks/useTransaction.ts",
        "src/app/api/create-topup/route.ts",
        "src/app/api/upload-proof/route.ts",
      ],
      exclude: [
        "src/**/__tests__/**",
        "src/**/*.{test,spec}.{ts,tsx}",
        "src/test-utils/**",
        "**/*.d.ts",
      ],
    },
  },
});
