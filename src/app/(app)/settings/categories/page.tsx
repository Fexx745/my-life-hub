import { CategoriesManager } from "@/components/settings/categories-manager";
import { SettingsNav } from "@/components/settings/settings-nav";

export default function SettingsCategoriesPage() {
  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">จัดการหมวดหมู่</h1>
        <p className="text-sm text-muted-foreground">
          เพิ่ม แก้ไข ลบหมวดหมู่ส่วนตัว หรือซ่อนหมวดหมู่เริ่มต้นที่ไม่ใช้งาน
        </p>
      </div>

      <SettingsNav />

      <CategoriesManager />
    </div>
  );
}
