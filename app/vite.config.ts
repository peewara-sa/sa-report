import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// build ออกมาเป็น dist/index.html ไฟล์เดียว (JS/CSS ฝังในไฟล์) → ดับเบิลคลิกเปิดได้เหมือนเดิม
// รหัส build: ฝังในแอป และเขียนเป็น dist/version.json → แอปบนเว็บเช็กเป็นระยะว่ามีเวอร์ชันใหม่หรือไม่
const BUILD_ID = new Date().toISOString();

export default defineConfig({
  base: "./",
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  plugins: [react(), tailwindcss(), viteSingleFile(), {
    name: "emit-version-json",
    apply: "build",
    generateBundle() { this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ build: BUILD_ID }) }); },
  }],
  // iife = script ธรรมดา (ไม่ใช่ ES module) เปิดจาก file:// ได้
  build: { modulePreload: false, rollupOptions: { output: { format: "iife" } } },
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
});
