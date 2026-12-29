import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/elf-workshop-chaos/",
  build: {
    chunkSizeWarningLimit: 650,
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
