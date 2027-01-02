import { SettingsNav } from "@/components/settings/settings-nav";
import { WalletsManager } from "@/components/settings/wallets-manager";

export default function SettingsWalletsPage() {
  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          บัญชีธนาคาร / กระเป๋าเงิน
        </h1>
        <p className="text-sm text-muted-foreground">
          จัดการบัญชีธนาคาร, อัปโหลดโลโก้, ตั้งเป็นบัญชีเงินเก็บ และปรับยอดคงเหลือจริง
        </p>
      </div>

      <SettingsNav />

      <WalletsManager />
    </div>
  );
}
