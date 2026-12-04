// อ่าน storage แบบไม่ throw (บางเบราว์เซอร์ปิด storage ตอนเปิดจาก file:// หรือโหมดส่วนตัว)
export function readStorage(kind: "local" | "session", key: string): string | null {
  try { return (kind === "local" ? window.localStorage : window.sessionStorage).getItem(key); } catch { return null; }
}
