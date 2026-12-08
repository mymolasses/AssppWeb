import { useState, useEffect, useRef } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import Alert from '../common/Alert';
import AppIcon from '../common/AppIcon';
import AppStoreLink from '../common/AppStoreLink';
import Spinner from '../common/Spinner';
import {
  isProductPreviewEnabled,
  previewProductAccounts,
  previewProductApp,
} from './productPreview';
import { useAccounts } from '../../hooks/useAccounts';
import { useDownloadAction } from '../../hooks/useDownloadAction';
import { useToastStore } from '../../store/toast';
import { useUiPreferencesStore } from '../../store/uiPreferences';
import { useSettingsStore } from '../../store/settings';
import { lookupApp } from '../../api/search';
import { preferredAccountEmail } from '../../utils/accountSelection';
import {
  createDelistedSoftwarePlaceholder,
  isDelistedPlaceholder,
} from '../../utils/delisted';
import type { Software } from '../../types';

export default function ProductDetail() {
  const { appId } = useParams<{ appId: string }>();
  const location = useLocation();
  const { accounts } = useAccounts();
  const { selectedAccountEmail, setSelectedAccountEmail } =
    useUiPreferencesStore();
  const { defaultCountry } = useSettingsStore();
  const { t } = useTranslation();
  const addToast = useToastStore((state) => state.addToast);
  const {
    startDownload,
    acquireLicense,
    toastDownloadError,
    toastLicenseError,
  } = useDownloadAction();

  const previewEnabled = isProductPreviewEnabled(location.search);
  const productAccounts = previewEnabled ? previewProductAccounts : accounts;
  const routeState = location.state as {
    app?: Software;
    country?: string;
    fromOwned?: boolean;
  } | null;
  const stateApp = previewEnabled ? previewProductApp : routeState?.app;
  const stateCountry = previewEnabled ? 'US' : routeState?.country;
  const fromOwned = Boolean(!previewEnabled && routeState?.fromOwned);
  const [country] = useState(stateCountry ?? defaultCountry ?? 'US');
  const [app, setApp] = useState<Software | null>(stateApp ?? null);
  const [isDelisted, setIsDelisted] = useState(() =>
    Boolean(stateApp && isDelistedPlaceholder(stateApp)),
  );
  const [loading, setLoading] = useState(!stateApp);
  const [selectedAccount, setSelectedAccount] = useState(selectedAccountEmail);
  const [loadingAction, setLoadingAction] = useState<
    'purchase' | 'download' | null
  >(null);
  const appliedInitialAccount = useRef(false);

  const account = productAccounts.find((a) => a.email === selectedAccount);
  const isDownloading = loadingAction === 'download';

  useEffect(() => {
    if (!stateApp && appId) {
      let cancelled = false;
      setLoading(true);
      lookupApp(appId, country)
        .then((result) => {
          if (cancelled) return;
          if (result) {
            setApp(result);
            setIsDelisted(false);
          } else if (/^\d+$/.test(appId) && Number(appId) > 0) {
            setApp(createDelistedSoftwarePlaceholder(Number(appId)));
            setIsDelisted(true);
          } else {
            setApp(null);
          }
          setLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          if (/^\d+$/.test(appId) && Number(appId) > 0) {
            setApp(createDelistedSoftwarePlaceholder(Number(appId)));
            setIsDelisted(true);
          }
          setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }
  }, [appId, stateApp, country]);

  useEffect(() => {
    if (!fromOwned || !stateApp || stateApp.id <= 0) return;
    let cancelled = false;
    lookupApp(String(stateApp.id), country)
      .then((catalogApp) => {
        if (cancelled) return;
        if (catalogApp) {
          setApp(catalogApp);
          setIsDelisted(false);
        } else {
          setIsDelisted(true);
          setApp((prev) => (prev ? { ...prev, price: -1 } : prev));
        }
      })
      .catch(() => {
        // Keep owned metadata when public lookup fails.
      });
    return () => {
      cancelled = true;
    };
  }, [fromOwned, stateApp, country]);

  useEffect(() => {
    if (productAccounts.length > 0) {
      const selectedStillExists = productAccounts.some(
        (a) => a.email === selectedAccount,
      );
      if (appliedInitialAccount.current && selectedStillExists) return;

      const nextAccount = preferredAccountEmail(
        productAccounts,
        selectedAccountEmail,
        country,
      );
      appliedInitialAccount.current = true;
      if (nextAccount === selectedAccount) return;
      setSelectedAccount(nextAccount);
      if (!previewEnabled) setSelectedAccountEmail(nextAccount);
    }
  }, [
    productAccounts,
    previewEnabled,
    country,
    selectedAccount,
    selectedAccountEmail,
    setSelectedAccountEmail,
  ]);

  if (loading) {
    return (
      <PageContainer title={t('search.product.title')}>
        <div className="text-center text-gray-500 py-12">{t('loading')}</div>
      </PageContainer>
    );
  }

  if (!app) {
    return (
      <PageContainer title={t('search.product.title')}>
        <p className="text-gray-500">{t('search.product.notFound')}</p>
      </PageContainer>
    );
  }

  async function handlePurchase() {
    if (!account || !app) return;
    setLoadingAction('purchase');
    try {
      if (previewEnabled) {
        await waitForPreviewAction();
        addToast(
          t('search.product.previewActionComplete'),
          'success',
          t('search.product.previewBadge'),
        );
        return;
      }
      await acquireLicense(account, app);
    } catch (e) {
      toastLicenseError(account, app, e);
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleDownload() {
    if (!account || !app) return;
    setLoadingAction('download');
    try {
      if (previewEnabled) {
        await waitForPreviewAction();
        addToast(
          t('search.product.previewActionComplete'),
          'success',
          t('search.product.previewBadge'),
        );
        return;
      }
      await startDownload(account, app);
    } catch (e) {
      toastDownloadError(account, app, e);
    } finally {
      setLoadingAction(null);
    }
  }

  const hasScreenshots = Boolean(app.screenshotUrls && app.screenshotUrls.length > 0);
  const hasReleaseNotes = Boolean(app.releaseNotes);

  return (
    <PageContainer>
      <div className="min-w-0 space-y-4 [overflow-wrap:anywhere] @3xl:space-y-6">
        {previewEnabled && (
          <Alert type="warning">
            <span className="font-semibold">
              {t('search.product.previewBadge')}
            </span>{' '}
            {t('search.product.previewDescription')}
          </Alert>
        )}

        {isDelisted && !previewEnabled && (
          <Alert type="warning">
            {t('search.delisted.productNotice', { id: app.id })}
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12 @3xl:gap-6">
          <section className="bento-card flex min-w-0 flex-col justify-between p-5 sm:p-6 @3xl:col-span-8">
            <div className="flex min-w-0 items-start gap-4 sm:gap-5">
              <div className="shrink-0">
                <AppIcon url={app.artworkUrl} name={app.name} size="lg" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-[1.5rem] font-semibold leading-tight tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[1.75rem]">
                  {app.name}
                </h1>
                <p className="mt-1 text-[15px] text-[#515154] dark:text-[#A1A1A6]">
                  {app.artistName}
                </p>
                <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs font-medium text-[#515154] dark:text-[#D1D1D6]">
                  <span className="rounded-full bg-[#F5F5F7] px-3 py-1 tabular-nums text-[#1D1D1F] dark:bg-[#2C2C2E] dark:text-[#F5F5F7]">
                    {app.formattedPrice ?? t('search.product.free')}
                  </span>
                  <span className="rounded-full bg-[#F5F5F7] px-3 py-1 dark:bg-[#2C2C2E]">
                    {app.primaryGenreName}
                  </span>
                  <span className="rounded-full bg-[#F5F5F7] px-3 py-1 tabular-nums dark:bg-[#2C2C2E]">
                    v{app.version}
                  </span>
                  <span className="tabular-nums text-[#6E6E73] dark:text-[#A1A1A6]">
                    ★ {app.averageUserRating.toFixed(1)} ({app.userRatingCount}{' '}
                    {t('search.product.ratings')})
                  </span>
                </div>
              </div>
            </div>
            {!previewEnabled && (
              <div className="mt-4">
                <AppStoreLink appId={app.id} country={country} />
              </div>
            )}
          </section>

          <div className="@3xl:col-span-4">
            {productAccounts.length === 0 ? (
              <Alert type="warning" className="h-full">
                <Link to="/accounts/add" className="font-semibold underline">
                  {t('search.product.addAccountLink')}
                </Link>{' '}
                {t('search.product.addAccountPrompt')}
              </Alert>
            ) : (
              <section className="bento-card flex h-full flex-col justify-between space-y-4 p-5 sm:p-6">
                <div className="min-w-0">
                  <label className="mb-1.5 block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                    {t('search.product.account')}
                  </label>
                  <select
                    value={selectedAccount}
                    onChange={(e) => {
                      setSelectedAccount(e.target.value);
                      if (!previewEnabled) setSelectedAccountEmail(e.target.value);
                    }}
                    className="bento-field w-full min-w-0 px-3.5 py-2 text-sm transition-colors"
                    disabled={loadingAction !== null}
                  >
                    {productAccounts.map((a) => (
                      <option key={a.email} value={a.email}>
                        {a.firstName} {a.lastName} ({a.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid min-w-0 grid-flow-col auto-cols-fr gap-2">
                  {(app.price === undefined || app.price === 0) && (
                    <button
                      type="button"
                      onClick={handlePurchase}
                      disabled={loadingAction !== null}
                      className="inline-flex min-h-10 w-full min-w-0 items-center justify-center whitespace-nowrap rounded-full border border-[#0071E3]/20 bg-[#0071E3]/[0.08] px-1.5 py-2 text-center text-xs font-medium leading-tight text-[#0062C7] transition-colors hover:bg-[#0071E3]/[0.14] disabled:opacity-50 sm:px-2.5 dark:border-[#2997FF]/25 dark:bg-[#2997FF]/[0.14] dark:text-[#2997FF] dark:hover:bg-[#2997FF]/[0.2]"
                    >
                      <span className="truncate">
                        {loadingAction === 'purchase'
                          ? t('search.product.processing')
                          : t('search.product.getLicense')}
                      </span>
                    </button>
                  )}
                  {app.kind !== 'mac-software' && (
                    <>
                      <button
                        type="button"
                        onClick={handleDownload}
                        disabled={loadingAction !== null || !account}
                        aria-busy={isDownloading}
                        className={`bento-btn-primary min-h-10 w-full min-w-0 gap-1 whitespace-nowrap px-1.5 py-2 text-center text-xs leading-tight transition-colors disabled:cursor-not-allowed sm:gap-1.5 sm:px-2.5 ${
                          !account || (loadingAction !== null && !isDownloading)
                            ? 'opacity-50'
                            : ''
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-4 w-4 shrink-0 items-center justify-center"
                        >
                          {isDownloading ? <Spinner /> : <DownloadIcon />}
                        </span>
                        <span className="truncate">
                          {t('search.product.download')}
                        </span>
                      </button>
                      <Link
                        to={`/search/${app.id}/versions`}
                        state={{ app, country }}
                        className="bento-btn-secondary min-h-10 w-full min-w-0 whitespace-nowrap px-1.5 py-2 text-center text-xs leading-tight transition-colors sm:px-2.5"
                      >
                        <span className="truncate">
                          {t('search.product.versionHistory')}
                        </span>
                      </Link>
                    </>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12 @3xl:gap-6">
          <section
            className={`bento-card p-5 sm:p-6 ${app.description ? '@3xl:col-span-4' : '@3xl:col-span-12'}`}
          >
            <h2 className="mb-3.5 text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
              {t('search.product.details')}
            </h2>
            <dl className="divide-y divide-black/[0.06] text-sm dark:divide-white/[0.08]">
              <div className="py-2.5 first:pt-0 last:pb-0">
                <dt className="text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                  {t('search.product.bundleId')}
                </dt>
                <dd className="mt-0.5 break-all font-mono text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {app.bundleID || `ID ${app.id}`}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#6E6E73] dark:text-[#A1A1A6]">
                  {t('search.product.version')}
                </dt>
                <dd className="font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {app.version}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#6E6E73] dark:text-[#A1A1A6]">
                  {t('search.product.size')}
                </dt>
                <dd className="font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {app.fileSizeBytes
                    ? `${(parseInt(app.fileSizeBytes) / 1024 / 1024).toFixed(1)} MB`
                    : 'N/A'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#6E6E73] dark:text-[#A1A1A6]">
                  {t('search.product.minOs')}
                </dt>
                <dd className="font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {app.minimumOsVersion}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5">
                <dt className="text-[#6E6E73] dark:text-[#A1A1A6]">
                  {t('search.product.seller')}
                </dt>
                <dd className="text-right font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {app.sellerName}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-2.5 last:pb-0">
                <dt className="text-[#6E6E73] dark:text-[#A1A1A6]">
                  {t('search.product.released')}
                </dt>
                <dd className="font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {app.releaseDate && !Number.isNaN(new Date(app.releaseDate).getTime())
                    ? new Date(app.releaseDate).toLocaleDateString()
                    : '—'}
                </dd>
              </div>
            </dl>
          </section>

          {app.description && (
            <section className="bento-card p-5 sm:p-6 @3xl:col-span-8">
              <h2 className="mb-3 text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                {t('search.product.description')}
              </h2>
              <p className="whitespace-pre-line text-[15px] leading-[1.55] text-[#515154] dark:text-[#D1D1D6]">
                {app.description}
              </p>
            </section>
          )}
        </div>

        {(hasReleaseNotes || hasScreenshots) && (
          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12 @3xl:gap-6">
            {hasReleaseNotes && (
              <section
                className={`bento-card p-5 sm:p-6 ${hasScreenshots ? '@3xl:col-span-4' : '@3xl:col-span-12'}`}
              >
                <h2 className="mb-3 text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {t('search.product.releaseNotes')}
                </h2>
                <p className="whitespace-pre-line text-sm leading-[1.55] text-[#515154] dark:text-[#D1D1D6]">
                  {app.releaseNotes}
                </p>
              </section>
            )}

            {hasScreenshots && (
              <section
                className={`bento-card p-5 sm:p-6 ${hasReleaseNotes ? '@3xl:col-span-8' : '@3xl:col-span-12'}`}
              >
                <h2 className="mb-3 text-[17px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {t('search.product.screenshots')}
                </h2>
                <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {app.screenshotUrls!.map((url, i) => (
                    <img
                      key={i}
                      src={url}
                      alt={`Screenshot ${i + 1}`}
                      className="h-64 shrink-0 snap-start snap-always rounded-2xl border border-black/[0.06] object-contain dark:border-white/[0.08] sm:h-80"
                      loading="lazy"
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </PageContainer>
  );
}

function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3v12m0 0 4-4m-4 4-4-4M5 19h14"
      />
    </svg>
  );
}

function waitForPreviewAction(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 2000);
  });
}
