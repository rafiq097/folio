/** Front end build, dev server and test settings. Used by `npm run dev`, `build` and `test`. */
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: "client",
  plugins: [react()],
  build: { outDir: "../dist/client", emptyOutDir: true },
  server: { port: 5173, proxy: { "/api": "http://localhost:3000" } },
  test: { root: ".", include: ["tests/**/*.test.ts"] },
});
