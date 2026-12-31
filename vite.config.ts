import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base: "./" রাখা হয়েছে যাতে GitHub Pages-এর repository sub-path
// (যেমন username.github.io/bazarbondhu/) এবং custom domain —
// দুই জায়গাতেই ছবি ও ফাইল ঠিকমতো লোড হয়।
export default defineConfig({
  plugins: [react()],
  base: "./",
});
