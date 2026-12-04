# SA Report (React)

เวอร์ชัน React ของ Requirement Report · ครบทุกแท็บแล้ว: **ภาพรวม, Business Requirement, User Story, Sprint Spillover, Traceability** (phase 4)

- ปุ่ม **ตั้งค่าคอลัมน์** (ไอคอนคอลัมน์ที่แถบบน) ใช้เปลี่ยนคอลัมน์ที่ระบบเลือกอัตโนมัติ รวมถึง Epic Link, Epic Name, Change Request (Issue link: Change), Changed Item(s) · มีจุดสีฟ้าที่ปุ่มเมื่อมีการแก้จากค่าอัตโนมัติ
- คอลัมน์ **Epic / Change Request** แสดงในตาราง "ข้อมูลไม่ครบถ้วน" (BR, User Story), ตาราง "ประวัติ Sprint ของ Story" และการ์ดใน Traceability (มีเฉพาะเมื่อไฟล์มีคอลัมน์นั้น)
- Chart เพิ่ม: **Cycle Time** และ **Release / Fix Version Content** อยู่แท็บ User Story · **Velocity** อยู่แท็บ Sprint Spillover (ไม่มี Story Points จะนับเป็นจำนวน Story แทน)
- Traceability มี 4 lane (ซ่อน/โชว์เลน Epic, BR, CR ได้ ระบบจำไว้ให้): **Epic → Business Requirement → User Story → Change Request** (BR จัดกลุ่มตาม Epic · lane CR รวม CR ของ BR และ Story ในแถวนั้น) · lane ที่ไฟล์ไม่มีข้อมูลจะซ่อนเอง · ชื่อ Epic ดึงจากแถว Epic ในไฟล์ ถ้าไม่มีแถว Epic จะแสดงเป็น Key

## เปิดใช้งานแบบไม่ต้องลงอะไร
ดับเบิลคลิก `../index.html` (หน้าแรกของโฟลเดอร์ จะพาไปที่แอปให้เอง) หรือ `dist/index.html` ได้เลย (เป็นไฟล์เดียว ใช้ออฟไลน์ได้ ยกเว้นฟอนต์)

เวอร์ชันเดิม (HTML ธรรมดา) ย้ายไปเก็บที่ `../legacy/` แล้ว ไม่ต้องแก้ตัวนั้นอีก

## Export รายงาน
ปุ่ม Export (ไอคอนไฟล์ลูกศรลงที่แถบบน) บันทึกหน้าที่เปิดอยู่เป็น **รูป PNG** (แปะ Confluence ได้), **PDF** (ผ่านหน้าพิมพ์ เลือก Save as PDF) หรือ **สรุป CSV**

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
| `src/features/` | หน้าจอแต่ละส่วน: layout, upload, report, sprint, trace, columns |
| `src/index.css` | สีทั้งหมด (light/dark + CHART COLORS ชุดเดียวกับเวอร์ชันเดิม) |

## ข้อมูลที่เก็บในเบราว์เซอร์
- วันที่ Sprint: `localStorage` key `saReport.sprintDates.v1` (รูปแบบเดียวกับเวอร์ชันเดิม)
- ไฟล์ CSV ล่าสุด และคอลัมน์ที่ตั้งเอง: `sessionStorage` (ปิดแท็บแล้วหาย · โหลดไฟล์ใหม่จะกลับไปใช้ค่าอัตโนมัติ)
