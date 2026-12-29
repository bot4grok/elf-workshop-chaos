import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/elf-workshop-chaos/",
  build: {
    chunkSizeWarningLimit: 600,
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
