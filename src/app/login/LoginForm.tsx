"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { login, type LoginState } from "./actions";

export function LoginForm({ initial }: { initial?: { email: string; password: string } }) {
  const t = useTranslations();
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <form action={formAction} className="card space-y-4">
      <label className="block text-sm font-semibold">
        {t("auth.email")}
        <input name="email" type="email" autoComplete="username" required defaultValue={state.email ?? initial?.email} className="field" />
      </label>
      <label className="block text-sm font-semibold">
        {t("auth.password")}
        <input name="password" type="password" autoComplete="current-password" required defaultValue={initial?.password} className="field" />
      </label>
      {state.error && (
        <p role="alert" className="notice-error">
          {t(`errors.${state.error}`)}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {t("auth.signIn")}
      </button>
    </form>
  );
}
