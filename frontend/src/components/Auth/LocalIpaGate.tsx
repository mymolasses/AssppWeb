import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { authHeaders } from "../../api/client";

const SESSION_KEY = "local-ipa-token";

export function isLocalIpaUnlocked(): boolean {
  return Boolean(sessionStorage.getItem(SESSION_KEY));
}

export default function LocalIpaGate({
  children,
  onUnlock,
}: {
  children: ReactNode;
  onUnlock?: () => void | Promise<void>;
}) {
  const { t } = useTranslation();
  const [unlocked, setUnlocked] = useState(isLocalIpaUnlocked);
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(false);
    try {
      const response = await fetch("/api/local-ipa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ password }),
      });
      const result = (await response.json()) as { ok: boolean };
      if (result.ok) {
        const token = (result as { token?: string }).token;
        if (token) sessionStorage.setItem(SESSION_KEY, token);
        setUnlocked(true);
        await onUnlock?.();
      } else {
        setError(true);
      }
    } catch {
      setError(true);
    } finally {
      setSubmitting(false);
    }
  }

  if (unlocked) return <>{children}</>;

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="bento-card w-full max-w-sm space-y-4 p-6"
      >
        <h1 className="text-[19px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
          {t("localIpa.title")}
        </h1>
        <p className="text-sm leading-6 text-[#515154] dark:text-[#A1A1A6]">
          {t("localIpa.description")}
        </p>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder={t("localIpa.placeholder")}
          autoFocus
          className="bento-field w-full px-3.5 py-2.5 text-base transition-colors"
        />
        {error && <p className="text-sm text-red-600 dark:text-red-400">{t("localIpa.error")}</p>}
        <button
          type="submit"
          disabled={submitting || !password}
          className="bento-btn-primary w-full px-5 transition-colors disabled:cursor-not-allowed"
        >
          {submitting ? t("localIpa.verifying") : t("localIpa.submit")}
        </button>
      </form>
    </div>
  );
}
