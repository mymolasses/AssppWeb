import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import Alert from '../common/Alert';
import AppIcon from '../common/AppIcon';
import CountrySelect from '../common/CountrySelect';
import Spinner from '../common/Spinner';
import { useAccounts } from '../../hooks/useAccounts';
import { useDownloadAction } from '../../hooks/useDownloadAction';
import { useSettingsStore } from '../../store/settings';
import { useToastStore } from '../../store/toast';
import { useUiPreferencesStore } from '../../store/uiPreferences';
import { lookupApp, parseSearchInput } from '../../api/search';
import { usesNativeStore } from '../../apple/nativeStore';
import { listVersions } from '../../apple/versionFinder';
import { preferredAccountEmail } from '../../utils/accountSelection';
import { createDelistedSoftwarePlaceholder } from '../../utils/delisted';
import { getErrorMessage } from '../../utils/error';
import { countryCodeMap, storeIdToCountry } from '../../apple/config';
import type { Software } from '../../types';

export default function AddDownload() {
  const { accounts, updateAccount } = useAccounts();
  const { defaultCountry } = useSettingsStore();
  const { selectedAccountEmail, setSelectedAccountEmail } =
    useUiPreferencesStore();
  const { t } = useTranslation();
  const addToast = useToastStore((s) => s.addToast);
  const {
    startDownload,
    acquireLicense,
    toastDownloadError,
    toastLicenseError,
  } = useDownloadAction();

  const [bundleId, setBundleId] = useState('');
  const [country, setCountry] = useState(defaultCountry || 'US');
  const [countryTouched, setCountryTouched] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState(selectedAccountEmail);
  const [app, setApp] = useState<Software | null>(null);
  const [isDelisted, setIsDelisted] = useState(false);
  const [versions, setVersions] = useState<string[]>([]);
  const [selectedVersion, setSelectedVersion] = useState('');
  const [step, setStep] = useState<'lookup' | 'ready' | 'versions'>('lookup');
  const [loadingAction, setLoadingAction] = useState<
    'lookup' | 'license' | 'versions' | 'download' | null
  >(null);

  const isLoading = loadingAction !== null;

  const availableCountryCodes = Array.from(
    new Set(
      accounts
        .map((a) => storeIdToCountry(a.store))
        .filter(Boolean) as string[],
    ),
  ).sort((a, b) =>
    t(`countries.${a}`, a).localeCompare(t(`countries.${b}`, b)),
  );

  const allCountryCodes = Object.keys(countryCodeMap).sort((a, b) =>
    t(`countries.${a}`, a).localeCompare(t(`countries.${b}`, b)),
  );

  const orderedAccounts = useMemo(() => {
    const matching = accounts.filter(
      (a) => storeIdToCountry(a.store) === country,
    );
    const others = accounts.filter(
      (a) => storeIdToCountry(a.store) !== country,
    );
    return [...matching, ...others];
  }, [accounts, country]);

  useEffect(() => {
    if (accounts.length === 0) {
      if (selectedAccount !== '') setSelectedAccount('');
      return;
    }
    if (accounts.some((a) => a.email === selectedAccount)) return;
    const next = preferredAccountEmail(
      accounts,
      selectedAccountEmail,
      country,
    );
    setSelectedAccount(next);
    setSelectedAccountEmail(next);
  }, [
    accounts,
    country,
    selectedAccount,
    selectedAccountEmail,
    setSelectedAccountEmail,
  ]);

  const account = accounts.find((a) => a.email === selectedAccount);

  useEffect(() => {
    if (countryTouched) return;
    const nextCountry = defaultCountry || 'US';
    if (nextCountry && nextCountry !== country) {
      setCountry(nextCountry);
    }
  }, [country, countryTouched, defaultCountry]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const raw = bundleId.trim();
    if (!raw) return;
    setLoadingAction('lookup');
    setVersions([]);
    setSelectedVersion('');
    try {
      const result = await lookupApp(raw, country);
      if (result) {
        setApp(result);
        setIsDelisted(false);
        setStep('ready');
        return;
      }
      const parsed = parseSearchInput(raw);
      if (parsed.type === 'appStoreId' && Number(parsed.value) > 0) {
        setApp(createDelistedSoftwarePlaceholder(Number(parsed.value)));
        setIsDelisted(true);
        setStep('ready');
        return;
      }
      addToast(t('downloads.add.notFound'), 'error');
    } catch (e) {
      addToast(getErrorMessage(e, t('downloads.add.lookupFailed')), 'error');
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleGetLicense() {
    if (!account || !app) return;
    setLoadingAction('license');
    try {
      await acquireLicense(account, app);
    } catch (e) {
      toastLicenseError(account, app, e);
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleLoadVersions() {
    if (!account || !app) return;
    setLoadingAction('versions');
    try {
      const result = await listVersions(account, app);
      setVersions(result.versions);
      if (!usesNativeStore(account)) {
        await updateAccount({ ...account, cookies: result.updatedCookies });
      }
      setStep('versions');
    } catch (e) {
      addToast(getErrorMessage(e, t('downloads.add.versionsFailed')), 'error');
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleDownload() {
    if (!account || !app) return;
    setLoadingAction('download');
    try {
      await startDownload(account, app, selectedVersion || undefined);
    } catch (e) {
      toastDownloadError(account, app, e);
    } finally {
      setLoadingAction(null);
    }
  }

  return (
    <PageContainer title={t('downloads.add.title')}>
      <div className="min-w-0 space-y-5">
        <form
          onSubmit={handleLookup}
          className="bento-card min-w-0 space-y-3.5 p-4 sm:space-y-4 sm:p-6"
        >
          <div className="min-w-0">
            <label className="mb-1.5 block text-xs font-medium text-[#6E6E73] sm:text-sm dark:text-[#A1A1A6]">
              {t('downloads.add.bundleId')}
            </label>
            <div className="flex min-w-0 items-center gap-2">
              <input
                type="text"
                value={bundleId}
                onChange={(e) => setBundleId(e.target.value)}
                placeholder={t('downloads.add.placeholder')}
                className="bento-field w-full min-w-0 flex-1 rounded-full px-4 py-2.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:text-[15px]"
                disabled={isLoading}
              />
              <button
                type="submit"
                disabled={isLoading || !bundleId.trim()}
                className="bento-btn-primary shrink-0 whitespace-nowrap px-5 py-2.5 text-sm transition-colors disabled:cursor-not-allowed"
              >
                {loadingAction === 'lookup'
                  ? t('downloads.add.lookingUp')
                  : t('downloads.add.lookup')}
              </button>
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-2 border-t border-black/[0.05] pt-3.5 sm:gap-3 dark:border-white/[0.07]">
            <CountrySelect
              value={country}
              onChange={(v) => {
                setCountry(v);
                setCountryTouched(true);
                const matching = accounts.find(
                  (a) => storeIdToCountry(a.store) === v,
                );
                if (matching) {
                  setSelectedAccount(matching.email);
                  setSelectedAccountEmail(matching.email);
                }
              }}
              availableCountryCodes={availableCountryCodes}
              allCountryCodes={allCountryCodes}
              disabled={isLoading}
              className="min-h-10 w-full min-w-0 max-w-full truncate rounded-full py-2 pl-3 text-xs sm:min-h-11 sm:text-sm"
            />
            <select
              value={selectedAccount}
              onChange={(e) => {
                setSelectedAccount(e.target.value);
                setSelectedAccountEmail(e.target.value);
              }}
              disabled={isLoading || orderedAccounts.length === 0}
              aria-label={t('search.product.account')}
              className="bento-field min-h-10 w-full min-w-0 max-w-full truncate rounded-full py-2 pl-3 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-11 sm:text-sm"
            >
              {orderedAccounts.length > 0 ? (
                orderedAccounts.map((a) => {
                  const cc = storeIdToCountry(a.store);
                  return (
                    <option key={a.email} value={a.email}>
                      {cc ? `[${cc}] ` : ''}
                      {a.firstName} {a.lastName} ({a.email})
                    </option>
                  );
                })
              ) : (
                <option value="">
                  {t('downloads.add.noAccountsForRegion')}
                </option>
              )}
            </select>
          </div>
        </form>

        {!app && !isLoading && (
          <div className="bento-empty flex min-w-0 flex-col items-center justify-center px-5 py-14 text-center sm:px-6">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E]">
              <svg
                className="h-7 w-7 text-[#0071E3] dark:text-[#2997FF]"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v6m3-3H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h3 className="mb-1.5 min-w-0 break-words text-center text-[17px] font-semibold text-[#1D1D1F] [overflow-wrap:anywhere] dark:text-[#F5F5F7]">
              {t('downloads.add.emptyTitle')}
            </h3>
            <p className="max-w-sm min-w-0 break-words text-center text-sm text-[#515154] [overflow-wrap:anywhere] dark:text-[#A1A1A6]">
              {t('downloads.add.emptyDesc')}
            </p>
          </div>
        )}

        {app && (
          <div className="bento-card min-w-0 space-y-4 p-5 sm:p-6">
            {isDelisted && (
              <Alert type="warning">
                {t('search.delisted.productNotice', { id: app.id })}
              </Alert>
            )}

            <div className="flex min-w-0 items-start gap-4">
              <AppIcon url={app.artworkUrl} name={app.name} size="md" />
              <div className="min-w-0 flex-1">
                <p
                  title={app.name}
                  className="min-w-0 break-words font-semibold text-[#1D1D1F] [overflow-wrap:anywhere] dark:text-[#F5F5F7]"
                >
                  {app.name}
                </p>
                <p
                  title={app.artistName}
                  className="min-w-0 break-words text-sm text-[#515154] [overflow-wrap:anywhere] dark:text-[#A1A1A6]"
                >
                  {app.artistName}
                </p>
                <p className="mt-0.5 min-w-0 break-all text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                  v{app.version} ·{' '}
                  {app.bundleID || `ID ${app.id}`}
                </p>
              </div>
            </div>

            {step === 'versions' && versions.length > 0 && (
              <div className="min-w-0">
                <label className="mb-1.5 block text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                  {t('downloads.add.versionOptional')}
                </label>
                <select
                  value={selectedVersion}
                  onChange={(e) => setSelectedVersion(e.target.value)}
                  className="bento-field w-full min-w-0 max-w-full truncate rounded-full px-3.5 py-2 text-sm transition-colors"
                >
                  <option value="">{t('downloads.add.latest')}</option>
                  {versions.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid min-w-0 grid-flow-col auto-cols-fr gap-2">
              {(app.price === undefined || app.price === 0) && (
                <button
                  type="button"
                  onClick={handleGetLicense}
                  disabled={isLoading || !account}
                  className="inline-flex min-h-10 w-full min-w-0 items-center justify-center whitespace-nowrap rounded-full border border-[#0071E3]/20 bg-[#0071E3]/[0.08] px-1.5 py-2 text-center text-xs font-medium leading-tight text-[#0062C7] transition-colors hover:bg-[#0071E3]/[0.14] disabled:cursor-not-allowed disabled:opacity-50 sm:px-2.5 dark:border-[#2997FF]/25 dark:bg-[#2997FF]/[0.14] dark:text-[#2997FF]"
                >
                  <span className="truncate">
                    {loadingAction === 'license'
                      ? t('downloads.add.processing')
                      : t('downloads.add.getLicense')}
                  </span>
                </button>
              )}
              {app.kind !== 'mac-software' && (
                <>
                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={isLoading || !account}
                    className="bento-btn-primary min-h-10 w-full min-w-0 gap-1.5 px-2.5 py-2 text-center text-xs leading-tight transition-colors disabled:cursor-not-allowed"
                  >
                    {loadingAction === 'download' && <Spinner />}
                    <span className="truncate">
                      {loadingAction === 'download'
                        ? t('downloads.add.processing')
                        : t('downloads.add.download')}
                    </span>
                  </button>
                  {step !== 'versions' && (
                    <button
                      type="button"
                      onClick={handleLoadVersions}
                      disabled={isLoading || !account}
                      className="bento-btn-secondary min-h-10 w-full min-w-0 px-2.5 py-2 text-center text-xs leading-tight transition-colors disabled:cursor-not-allowed"
                    >
                      <span className="truncate">
                        {loadingAction === 'versions'
                          ? t('downloads.add.processing')
                          : t('downloads.add.selectVersion')}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
