import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/db";
import { isDemoMode } from "@/lib/demo";
import { DemoAccounts } from "./DemoAccounts";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  const t = await getTranslations("auth");
  const accounts = isDemoMode()
    ? await getDb().business.findMany({
        where: { isDemo: true },
        select: { id: true, name: true, type: true, role: true, country: true, verified: true },
        orderBy: [{ country: "asc" }, { role: "asc" }, { name: "asc" }],
      })
    : [];

  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-2xl font-bold text-forest">{t("title")}</h1>
      <LoginForm />
      <p className="text-center text-sm">
        <Link href="/register" className="font-semibold underline">
          {t("register")}
        </Link>
      </p>
      {accounts.length > 0 && <DemoAccounts accounts={accounts} />}
    </div>
  );
}
