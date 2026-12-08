import { useTranslation } from "react-i18next";
import { useAccounts } from "./useAccounts";
import { useToastStore } from "../store/toast";
import { useDownloadsStore } from "../store/downloads";
import { getDownloadInfo, isDownloadAuthExpired } from "../apple/download";
import { usesNativeStore } from "../apple/nativeStore";
import { isPurchaseAuthExpired, purchaseApp } from "../apple/purchase";
import { authenticate } from "../apple/authenticate";
import { apiPost, apiGet } from "../api/client";
import { accountHash } from "../utils/account";
import { getErrorMessage } from "../utils/error";
import { getAccountContext } from "../utils/toast";
import type { Account, Software } from "../types";

let cachedMaxDownloadMB: { value: number; expiresAt: number } | null = null;

async function fetchMaxDownloadMB(): Promise<number> {
  if (import.meta.env.MODE !== 'test' && cachedMaxDownloadMB && Date.now() < cachedMaxDownloadMB.expiresAt) {
    return cachedMaxDownloadMB.value;
  }
  const settings = await apiGet<{ maxDownloadMB: number }>("/api/settings");
  const value = Number(settings?.maxDownloadMB) || 0;
  cachedMaxDownloadMB = { value, expiresAt: Date.now() + 60_000 };
  return value;
}

/**
 * Shared hook for download & purchase actions.
 * Eliminates the duplicated flow across ProductDetail, VersionHistory, and AddDownload.
 */
export function useDownloadAction() {
  const { updateAccount } = useAccounts();
  const addToast = useToastStore((s) => s.addToast);
  const fetchTasks = useDownloadsStore((s) => s.fetchTasks);
  const { t } = useTranslation();

  async function reauthenticate(account: Account): Promise<Account> {
    const renewed = await authenticate(
      account.email,
      account.password,
      undefined,
      account.cookies,
      account.deviceIdentifier,
      account.authMethod ?? 'native',
      account.nativeState,
    );
    await updateAccount(renewed);
    return renewed;
  }

  async function startDownload(
    account: Account,
    app: Software,
    versionId?: string,
  ) {
    const ctx = getAccountContext(account, t);
    const appName = app.name;

    if (app.fileSizeBytes) {
      try {
        const maxDownloadMB = await fetchMaxDownloadMB();
        if (maxDownloadMB > 0) {
          const sizeMB = parseInt(app.fileSizeBytes, 10) / (1024 * 1024);
          if (sizeMB > maxDownloadMB) {
            addToast(
              t("toast.downloadLimit.message", {
                appName,
                size: sizeMB.toFixed(2),
                limit: maxDownloadMB,
              }),
              "error",
              t("toast.title.downloadLimit"),
            );
            return;
          }
        }
      } catch {
        // Backend still enforces this limit if settings cannot be fetched.
      }
    }

    let currentAccount = account;
    let downloadResult: Awaited<ReturnType<typeof getDownloadInfo>>;
    try {
      downloadResult = await getDownloadInfo(currentAccount, app, versionId);
    } catch (error) {
      if (!isDownloadAuthExpired(error)) {
        throw error;
      }
      currentAccount = await reauthenticate(currentAccount);
      downloadResult = await getDownloadInfo(currentAccount, app, versionId);
    }

    const { output, updatedCookies } = downloadResult;
    if (!usesNativeStore(currentAccount)) {
      await updateAccount({ ...currentAccount, cookies: updatedCookies });
    }
    const hash = await accountHash(currentAccount);
    const resolvedSoftware: Software = {
      ...app,
      bundleID: app.bundleID || output.bundleID || `app.${app.id}`,
      name:
        (!app.name || app.name.startsWith("App #")) && output.itemName
          ? output.itemName
          : app.name || output.itemName || `App #${app.id}`,
      artistName: app.artistName || output.artistName || "",
      sellerName: app.sellerName || output.artistName || "",
      artworkUrl: app.artworkUrl || output.artworkURL || "",
      version: output.bundleShortVersionString,
    };

    await apiPost("/api/downloads", {
      software: resolvedSoftware,
      accountHash: hash,
      storefrontId: currentAccount.store,
      downloadURL: output.downloadURL,
      artworkURL: output.artworkURL,
      sinfs: output.sinfs,
      iTunesMetadata: output.iTunesMetadata,
    });

    fetchTasks();

    addToast(
      t("toast.msg", { appName: resolvedSoftware.name, ...ctx }),
      "info",
      t("toast.title.downloadStarted"),
    );
  }

  async function acquireLicense(account: Account, app: Software) {
    const ctx = getAccountContext(account, t);
    const appName = app.name;

    let currentAccount = account;
    let result: Awaited<ReturnType<typeof purchaseApp>>;
    try {
      result = await purchaseApp(currentAccount, app);
    } catch (error) {
      if (!isPurchaseAuthExpired(error)) {
        throw error;
      }
      currentAccount = await reauthenticate(currentAccount);
      result = await purchaseApp(currentAccount, app);
    }

    if (!usesNativeStore(currentAccount)) {
      await updateAccount({ ...currentAccount, cookies: result.updatedCookies });
    }

    addToast(
      t("toast.msg", { appName, ...ctx }),
      "success",
      t(result.alreadyOwned ? "toast.title.licenseOwned" : "toast.title.licenseSuccess"),
    );
  }

  function toastDownloadError(account: Account, app: Software, error: unknown) {
    const ctx = getAccountContext(account, t);
    addToast(
      t("toast.msgFailed", {
        appName: app.name,
        ...ctx,
        error: getErrorMessage(error, t("toast.title.downloadFailed")),
      }),
      "error",
      t("toast.title.downloadFailed"),
    );
  }

  function toastLicenseError(account: Account, app: Software, error: unknown) {
    const ctx = getAccountContext(account, t);
    addToast(
      t("toast.msgFailed", {
        appName: app.name,
        ...ctx,
        error: getErrorMessage(error, t("toast.title.licenseFailed")),
      }),
      "error",
      t("toast.title.licenseFailed"),
    );
  }

  return {
    startDownload,
    acquireLicense,
    toastDownloadError,
    toastLicenseError,
  };
}
