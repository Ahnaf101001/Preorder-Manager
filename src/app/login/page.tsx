import type { Metadata } from "next";
import Link from "next/link";
import { LogoIcon } from "@/components/icons";
import { LoginForm } from "@/components/LoginForm";
import { ThemeToggle } from "@/components/ThemeToggle";
import { isAuthEnabled } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
};

/** Only same-site relative paths are allowed as the post-login destination. */
function safeNext(raw: string | string[] | undefined) {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/dashboard";
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = safeNext((await searchParams).next);
  const enabled = isAuthEnabled();

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex justify-end p-4">
        <ThemeToggle />
      </div>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="glass w-full max-w-sm animate-scale-in p-6 sm:p-8">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-sky-500 text-white">
            <LogoIcon size={20} strokeWidth={2} />
          </span>
          <h1 className="mt-5 text-xl font-semibold tracking-tight">Sign in to Preorder Manager</h1>
          {enabled ? (
            <>
              <p className="mt-1 mb-6 text-sm text-slate-500 dark:text-slate-400">The merchant dashboard is password protected.</p>
              <LoginForm next={next} />
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Password protection is off, so the dashboard is open in demo mode. Set <code className="font-mono">ADMIN_PASSWORD</code> to require sign-in.
              </p>
              <Link href={next} className="btn btn-primary mt-6 h-10 w-full">
                Continue to dashboard
              </Link>
            </>
          )}
          <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Looking to order?{" "}
            <Link href="/order" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
              Visit the storefront
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
