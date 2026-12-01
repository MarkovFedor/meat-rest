import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: { main: "index.html", analytics: "analytics/index.html" },
    },
  },
  test: { environment: "jsdom", globals: true, testTimeout: 10000 },
});
