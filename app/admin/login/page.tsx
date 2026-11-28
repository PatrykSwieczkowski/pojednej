import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = { title: "Logowanie" };

export default function LoginPage() {
  return (
    <main className="admin-shell grid min-h-dvh place-items-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-sm">
        <p className="mb-6 text-center font-display text-5xl leading-none font-black tracking-[-0.02em]">pojednej</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
