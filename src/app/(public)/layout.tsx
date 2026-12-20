import Link from "next/link";
import { PublicHeader } from "@/components/PublicHeader";
import { StoreProvider } from "@/components/StoreProvider";
import { getSettings } from "@/lib/settings";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  const year = new Date().getFullYear();
  return (
    <StoreProvider settings={settings}>
      <div className="flex min-h-dvh flex-col">
        <PublicHeader storeName={settings.storeName} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">{children}</main>
        <footer className="border-t border-slate-200/70 dark:border-white/6 print:hidden">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:text-slate-400">
            <p>
              © {year} {settings.storeName}
              {settings.supportEmail && (
                <>
                  {" · "}
                  <a href={`mailto:${settings.supportEmail}`} className="hover:text-slate-900 dark:hover:text-white">
                    {settings.supportEmail}
                  </a>
                </>
              )}
            </p>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-1">
              <Link href="/order" className="hover:text-slate-900 dark:hover:text-white">Place a preorder</Link>
              <Link href="/track" className="hover:text-slate-900 dark:hover:text-white">Track an order</Link>
              <Link href="/dashboard" className="hover:text-slate-900 dark:hover:text-white">Merchant dashboard</Link>
            </nav>
          </div>
        </footer>
      </div>
    </StoreProvider>
  );
}
