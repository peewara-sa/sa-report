# SA Report (React)

เวอร์ชัน React ของ Mapping Checker · ตอนนี้มีแท็บ **ภาพรวม, Business Requirement, User Story, Sprint Spillover** (phase 3)
แท็บ Traceability ยังใช้ `../index.html` เวอร์ชันเดิมไปก่อน

## เปิดใช้งานแบบไม่ต้องลงอะไร
ดับเบิลคลิก `dist/index.html` ได้เลย (เป็นไฟล์เดียว ใช้ออฟไลน์ได้ ยกเว้นฟอนต์)

## แก้โค้ด / ดูผลแบบสด (ต้องมี Node.js 20.19 ขึ้นไป)
```bash
cd ~/requirement-report/app
npm install      # ครั้งแรกครั้งเดียว (โหลด library ลง node_modules/)
npm run dev      # เปิด http://localhost:5173 แก้ไฟล์แล้วหน้าเว็บเปลี่ยนเอง
npm run build    # สร้าง dist/index.html ใหม่
```

## โครงสร้าง
| โฟลเดอร์ | มีอะไร |
| --- | --- |
| `src/lib/` | logic ล้วน ๆ ที่ยกมาจากเวอร์ชันเดิม: อ่าน CSV, หาคอลัมน์, คำนวณ Sprint, วันที่ |
| `src/components/report/` | การ์ดและกราฟของรายงาน (donut, แท่ง, timeline, CR, ตาราง) |
| `src/components/ui/` | shadcn/ui components (Button, Dialog, Popover, Calendar, Select, Tabs) |
| `src/features/` | หน้าจอแต่ละส่วน: layout, upload, sprint |
| `src/index.css` | สีทั้งหมด (light/dark + CHART COLORS ชุดเดียวกับเวอร์ชันเดิม) |

## ข้อมูลที่เก็บในเบราว์เซอร์
- วันที่ Sprint: `localStorage` key `saReport.sprintDates.v1` (รูปแบบเดียวกับเวอร์ชันเดิม)
- ไฟล์ CSV ล่าสุด: `sessionStorage` (ปิดแท็บแล้วหาย)
