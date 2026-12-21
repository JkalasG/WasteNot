import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/icons";
import { getDb } from "@/lib/db";
import { demoPassword, isDemoMode } from "@/lib/demo";
import { DemoAccounts } from "./DemoAccounts";
import { LoginForm } from "./LoginForm";

/** Filled in on the sign-in form while the demo is on, so one tap on "Sign in" is enough. */
// The demo starts where a seller does: publishing a lot with a photo.
const demoEmail = "espiga@demo.wastenot.test";

export default async function LoginPage() {
  const t = await getTranslations("auth");
  const demo = isDemoMode();
  const accounts = demo
    ? await getDb().business.findMany({
        where: { isDemo: true },
        select: { id: true, name: true, type: true, role: true, country: true, verified: true },
        orderBy: [{ country: "asc" }, { role: "asc" }, { name: "asc" }],
      })
    : [];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-forest text-white">
          <Logo className="size-8" />
        </span>
        <div>
          <h1 className="text-2xl leading-tight font-extrabold text-forest">{t("title")}</h1>
          {demo && <p className="text-sm text-slate-600">{t("prefilled")}</p>}
        </div>
      </div>
      <LoginForm initial={demo ? { email: demoEmail, password: demoPassword } : undefined} />
      <p className="text-center text-sm">
        <Link href="/register" className="font-bold text-forest underline">
          {t("register")}
        </Link>
      </p>
      {accounts.length > 0 && <DemoAccounts accounts={accounts} />}
    </div>
  );
}
