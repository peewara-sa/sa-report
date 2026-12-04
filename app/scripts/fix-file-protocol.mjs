// หลัง build: ย้าย <script type="module"> ที่ฝังใน <head> ไปท้าย <body> เป็น script ธรรมดา
// เพื่อให้ดับเบิลคลิก dist/index.html (file://) แล้วทำงานได้ทุกเบราว์เซอร์ (รวม Safari)
import { readFileSync, writeFileSync } from "node:fs";
const file = new URL("../dist/index.html", import.meta.url);
let html = readFileSync(file, "utf8");
const re = /<script type="module"[^>]*>([\s\S]*?)<\/script>/;
const m = html.match(re);
if (!m) throw new Error("ไม่พบ module script ใน dist/index.html");
html = html.replace(re, "");
const code = m[1].replaceAll("</script", "<\\/script");
html = html.replace(/<\/body>/, () => `<script>${code}</script>\n</body>`);
writeFileSync(file, html);
console.log("dist/index.html: ใช้ classic script แล้ว (เปิดจาก file:// ได้)");
