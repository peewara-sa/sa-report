import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// build ออกมาเป็น dist/index.html ไฟล์เดียว (JS/CSS ฝังในไฟล์) → ดับเบิลคลิกเปิดได้เหมือนเดิม
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), viteSingleFile()],
  // iife = script ธรรมดา (ไม่ใช่ ES module) เปิดจาก file:// ได้
  build: { modulePreload: false, rollupOptions: { output: { format: "iife" } } },
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
});
