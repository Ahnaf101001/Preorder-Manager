import { AdminShell } from "@/components/AdminShell";
import { StoreProvider } from "@/components/StoreProvider";
import { isAuthEnabled } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <StoreProvider settings={settings}>
      <AdminShell storeName={settings.storeName} authEnabled={isAuthEnabled()}>
        {children}
      </AdminShell>
    </StoreProvider>
  );
}
