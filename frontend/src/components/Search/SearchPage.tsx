import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import AppIcon from '../common/AppIcon';
import CountrySelect from '../common/CountrySelect';
import Spinner from '../common/Spinner';
import { useAccounts } from '../../hooks/useAccounts';
import { useSearch } from '../../hooks/useSearch';
import { useSettingsStore } from '../../store/settings';
import { useToastStore } from '../../store/toast';
import { useUiPreferencesStore } from '../../store/uiPreferences';
import { parseSearchInput } from '../../api/search';
import { listOwnedApps, usesNativeStore } from '../../apple/nativeStore';
import { preferredAccountEmail } from '../../utils/accountSelection';
import {
  createDelistedSoftwarePlaceholder,
  softwareFromOwnedApp,
} from '../../utils/delisted';
import { getErrorMessage } from '../../utils/error';
import { countryCodeMap, storeIdToCountry } from '../../apple/config';
import type { OwnedAppItem } from '../../types';

type SearchMode = 'catalog' | 'purchased';

export default function SearchPage() {
  const { t } = useTranslation();
  const { defaultCountry, defaultEntity } = useSettingsStore();
  const { accounts } = useAccounts();
  const { selectedAccountEmail, setSelectedAccountEmail } =
    useUiPreferencesStore();
  const initialCountry = defaultCountry || 'US';
  const addToast = useToastStore((s) => s.addToast);

  const {
    term,
    country,
    entity,
    results,
    loading,
    error,
    search,
    setSearchParam,
    setSearchDefaults,
  } = useSearch();

  const [mode, setMode] = useState<SearchMode>('catalog');
  const [hasSearchedCatalog, setHasSearchedCatalog] = useState(false);
  const [ownedAccountEmail, setOwnedAccountEmail] =
    useState(selectedAccountEmail);
  const [ownedFilter, setOwnedFilter] = useState('');
  const [ownedApps, setOwnedApps] = useState<OwnedAppItem[]>([]);
  const [ownedLoading, setOwnedLoading] = useState(false);
  const [ownedLoadedFor, setOwnedLoadedFor] = useState('');

  useEffect(() => {
    if (error) {
      addToast(error, 'error');
    }
  }, [error, addToast]);

  useEffect(() => {
    setSearchDefaults({ country: initialCountry, entity: defaultEntity });
  }, [initialCountry, defaultEntity, setSearchDefaults]);

  const activeCountry = country || initialCountry;
  const activeEntity = entity || defaultEntity;

  const nativeAccounts = useMemo(
    () => accounts.filter(usesNativeStore),
    [accounts],
  );

  useEffect(() => {
    if (nativeAccounts.length === 0) {
      if (ownedAccountEmail !== '') setOwnedAccountEmail('');
      return;
    }
    if (nativeAccounts.some((a) => a.email === ownedAccountEmail)) return;
    const next = preferredAccountEmail(
      nativeAccounts,
      selectedAccountEmail,
      activeCountry,
    );
    setOwnedAccountEmail(next);
  }, [
    nativeAccounts,
    ownedAccountEmail,
    selectedAccountEmail,
    activeCountry,
  ]);

  const selectedOwnedAccount = nativeAccounts.find(
    (a) => a.email === ownedAccountEmail,
  );
  const ownedAccountCountry =
    (selectedOwnedAccount && storeIdToCountry(selectedOwnedAccount.store)) ||
    activeCountry;

  async function handleLoadOwned(forceRefresh = false) {
    if (!selectedOwnedAccount || ownedLoading) return;
    setOwnedLoading(true);
    try {
      const items = await listOwnedApps(selectedOwnedAccount, forceRefresh);
      setOwnedApps(items);
      setOwnedLoadedFor(selectedOwnedAccount.email);
    } catch (e) {
      addToast(
        getErrorMessage(e, t('search.purchased.loadFailed')),
        'error',
      );
    } finally {
      setOwnedLoading(false);
    }
  }

  useEffect(() => {
    if (
      mode === 'purchased' &&
      selectedOwnedAccount &&
      ownedLoadedFor !== selectedOwnedAccount.email &&
      !ownedLoading
    ) {
      void handleLoadOwned(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, selectedOwnedAccount?.email]);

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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!term.trim()) return;
    setHasSearchedCatalog(true);
    void search(term.trim(), activeCountry, activeEntity);
  }

  const parsedCatalogInput = useMemo(
    () => (term.trim() ? parseSearchInput(term.trim()) : null),
    [term],
  );
  const directCatalogAppId =
    parsedCatalogInput?.type === 'appStoreId'
      ? Number(parsedCatalogInput.value)
      : null;

  const filteredOwnedApps = useMemo(() => {
    const q = ownedFilter.trim().toLowerCase();
    if (!q) return ownedApps;
    const parsed = parseSearchInput(ownedFilter.trim());
    const idTarget = parsed.type === 'appStoreId' ? parsed.value : null;
    return ownedApps.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.bundleID.toLowerCase().includes(q) ||
        String(item.id).includes(q) ||
        (idTarget !== null && String(item.id) === idTarget),
    );
  }, [ownedApps, ownedFilter]);

  const parsedOwnedInput = useMemo(
    () => (ownedFilter.trim() ? parseSearchInput(ownedFilter.trim()) : null),
    [ownedFilter],
  );
  const directOwnedAppId =
    parsedOwnedInput?.type === 'appStoreId'
      ? Number(parsedOwnedInput.value)
      : null;

  return (
    <PageContainer title={t('search.title')}>
      <div className="bento-card mb-6 space-y-3.5 p-4 sm:mb-7 sm:space-y-4 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label={t('search.modes.label')}
            className="grid w-full grid-cols-2 rounded-full bg-[#F2F2F5] p-1 sm:inline-grid sm:w-auto dark:bg-[#242428]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'catalog'}
              onClick={() => setMode('catalog')}
              className={`min-h-9 rounded-full px-3.5 text-xs font-medium transition-colors sm:px-5 ${
                mode === 'catalog'
                  ? 'bg-white text-[#1D1D1F] shadow-xs dark:bg-[#18181B] dark:text-[#F5F5F7]'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-[#F5F5F7]'
              }`}
            >
              {t('search.modes.catalog')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'purchased'}
              onClick={() => setMode('purchased')}
              className={`min-h-9 rounded-full px-3.5 text-xs font-medium transition-colors sm:px-5 ${
                mode === 'purchased'
                  ? 'bg-white text-[#1D1D1F] shadow-xs dark:bg-[#18181B] dark:text-[#F5F5F7]'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-[#F5F5F7]'
              }`}
            >
              {t('search.modes.purchased')}
            </button>
          </div>
        </div>

        {mode === 'catalog' ? (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B] sm:left-4 sm:h-5 sm:w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.8}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m21 21-4.35-4.35m0 0A7.5 7.5 0 1 0 6.05 6.05a7.5 7.5 0 0 0 10.6 10.6Z"
                  />
                </svg>
                <input
                  type="text"
                  value={term}
                  onChange={(e) => {
                    setHasSearchedCatalog(false);
                    setSearchParam({ term: e.target.value });
                  }}
                  placeholder={t('search.placeholder')}
                  className="bento-field w-full rounded-full py-2.5 pl-10 pr-3.5 text-sm placeholder:text-[#86868B] transition-colors sm:py-3 sm:pl-11 sm:pr-4 sm:text-[15px]"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !term.trim()}
                className="bento-btn-primary shrink-0 whitespace-nowrap px-4 py-2.5 text-sm transition-colors disabled:cursor-not-allowed sm:px-6 sm:py-3 sm:text-[15px]"
              >
                {loading ? t('search.searching') : t('search.button')}
              </button>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-black/[0.05] pt-3.5 sm:flex sm:justify-between sm:gap-3 dark:border-white/[0.07]">
              <CountrySelect
                value={activeCountry}
                onChange={(c) => setSearchParam({ country: c })}
                availableCountryCodes={availableCountryCodes}
                allCountryCodes={allCountryCodes}
                className="min-h-10 w-full min-w-0 truncate rounded-full py-2 pl-3 text-xs sm:min-h-11 sm:w-64 sm:py-2.5 sm:pl-3.5 sm:text-[15px]"
              />
              <div
                role="group"
                aria-label={t('settings.defaults.entity')}
                className="inline-grid shrink-0 grid-cols-3 rounded-full bg-[#F2F2F5] p-1 dark:bg-[#242428]"
              >
                {[
                  { value: 'iPhone', label: 'iPhone' },
                  { value: 'iPad', label: 'iPad' },
                  { value: 'macSoftware', label: 'Mac' },
                ].map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setSearchParam({ entity: item.value })}
                    aria-pressed={activeEntity === item.value}
                    className={`min-h-8 rounded-full px-2.5 text-xs font-medium transition-colors sm:min-h-9 sm:px-4 ${
                      activeEntity === item.value
                        ? 'bg-white text-[#1D1D1F] shadow-xs dark:bg-[#18181B] dark:text-[#F5F5F7]'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-[#F5F5F7]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </form>
        ) : (
          <div className="space-y-3.5">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#86868B] sm:left-4 sm:h-5 sm:w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.8}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m21 21-4.35-4.35m0 0A7.5 7.5 0 1 0 6.05 6.05a7.5 7.5 0 0 0 10.6 10.6Z"
                  />
                </svg>
                <input
                  type="text"
                  value={ownedFilter}
                  onChange={(e) => setOwnedFilter(e.target.value)}
                  placeholder={t('search.purchased.filterPlaceholder')}
                  className="bento-field w-full rounded-full py-2.5 pl-10 pr-3.5 text-sm placeholder:text-[#86868B] transition-colors sm:py-3 sm:pl-11 sm:pr-4 sm:text-[15px]"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleLoadOwned(true)}
                disabled={ownedLoading || !selectedOwnedAccount}
                className="bento-btn-primary shrink-0 gap-1.5 whitespace-nowrap px-4 py-2.5 text-sm transition-colors disabled:cursor-not-allowed sm:px-6 sm:py-3 sm:text-[15px]"
              >
                {ownedLoading && <Spinner />}
                <span>
                  {ownedLoading
                    ? t('search.purchased.loading')
                    : t('search.purchased.refresh')}
                </span>
              </button>
            </div>

            {nativeAccounts.length > 0 ? (
              <div className="flex items-center gap-2 border-t border-black/[0.05] pt-3.5 dark:border-white/[0.07]">
                <select
                  value={ownedAccountEmail}
                  onChange={(e) => {
                    setOwnedAccountEmail(e.target.value);
                    setSelectedAccountEmail(e.target.value);
                  }}
                  disabled={ownedLoading}
                  aria-label={t('search.product.account')}
                  className="bento-field min-h-10 min-w-0 flex-1 truncate rounded-full py-2 pl-3.5 text-xs transition-colors sm:min-h-11 sm:text-sm"
                >
                  {nativeAccounts.map((a) => {
                    const cc = storeIdToCountry(a.store);
                    const regionTag = cc ? ` [${cc}]` : '';
                    return (
                      <option key={a.email} value={a.email}>
                        {a.firstName} {a.lastName} ({a.email}){regionTag}
                      </option>
                    );
                  })}
                </select>
                <span className="shrink-0 rounded-full bg-[#F2F2F5] px-3 py-1.5 text-xs font-medium tabular-nums text-[#515154] dark:bg-[#242428] dark:text-[#A1A1A6]">
                  {t('search.purchased.count', {
                    shown: filteredOwnedApps.length,
                    total: ownedApps.length,
                  })}
                </span>
              </div>
            ) : (
              <div className="border-t border-black/[0.05] pt-3.5 text-xs text-[#6E6E73] dark:border-white/[0.07] dark:text-[#A1A1A6]">
                <Link
                  to="/accounts/add"
                  className="font-semibold text-[#0062C7] underline dark:text-[#2997FF]"
                >
                  {t('search.product.addAccountLink')}
                </Link>{' '}
                {t('search.purchased.needAccount')}
              </div>
            )}
          </div>
        )}
      </div>

      {mode === 'catalog' && (
        <>
          {directCatalogAppId !== null &&
            directCatalogAppId > 0 &&
            !loading &&
            results.length === 0 && (
              <div className="bento-card-tint mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {t('search.delisted.directTitle', {
                      id: directCatalogAppId,
                    })}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#515154] dark:text-[#A1A1A6]">
                    {hasSearchedCatalog
                      ? t('search.delisted.directNotFoundDesc')
                      : t('search.delisted.directDesc')}
                  </p>
                </div>
                <Link
                  to={`/search/${directCatalogAppId}`}
                  state={{
                    app: createDelistedSoftwarePlaceholder(directCatalogAppId),
                    country: activeCountry,
                  }}
                  className="bento-btn-primary shrink-0 px-4 py-2 text-xs sm:text-sm"
                >
                  {t('search.delisted.openRecovery')}
                </Link>
              </div>
            )}

          {results.length === 0 && !loading && !error && (
            <div className="bento-empty flex flex-col items-center justify-center px-6 py-14 text-center">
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
                    d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
                  />
                </svg>
              </div>
              <h3 className="mb-1.5 text-[17px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                {t('search.empty')}
              </h3>
              <p className="max-w-md text-[15px] leading-[1.45] text-[#515154] dark:text-[#A1A1A6]">
                {t('search.emptyDesc')}
              </p>
              <p className="mt-3 max-w-md text-xs leading-5 text-[#6E6E73] dark:text-[#A1A1A6]">
                {t('search.delisted.tip')}
              </p>
            </div>
          )}

          {results.length > 0 && (
            <div className="grid grid-cols-1 gap-3.5 @3xl:grid-cols-2 @3xl:gap-4">
              {results.map((app) => (
                <Link
                  key={app.id}
                  to={`/search/${app.id}`}
                  state={{ app, country: activeCountry }}
                  className="bento-card flex items-center gap-4 p-4 transition-colors hover:border-[#0071E3]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:hover:border-[#2997FF]/35"
                >
                  <AppIcon url={app.artworkUrl} name={app.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {app.name}
                    </p>
                    <p className="truncate text-sm text-[#515154] dark:text-[#A1A1A6]">
                      {app.artistName}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2 overflow-hidden text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                      <span className="shrink-0 rounded-full bg-[#F5F5F7] px-2 py-0.5 font-medium tabular-nums text-[#1D1D1F] dark:bg-[#2C2C2E] dark:text-[#F5F5F7]">
                        {app.formattedPrice ?? t('search.free')}
                      </span>
                      <span className="truncate">{app.primaryGenreName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0 tabular-nums">
                        ★ {app.averageUserRating.toFixed(1)}
                      </span>
                    </div>
                  </div>
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-lg text-[#0071E3] dark:bg-[#2C2C2E] dark:text-[#2997FF]"
                    aria-hidden="true"
                  >
                    ›
                  </span>
                </Link>
              ))}
            </div>
          )}
        </>
      )}

      {mode === 'purchased' && (
        <>
          {directOwnedAppId !== null &&
            directOwnedAppId > 0 &&
            !ownedLoading &&
            filteredOwnedApps.length === 0 && (
              <div className="bento-card-tint mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {t('search.delisted.directTitle', { id: directOwnedAppId })}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[#515154] dark:text-[#A1A1A6]">
                    {t('search.delisted.directDesc')}
                  </p>
                </div>
                <Link
                  to={`/search/${directOwnedAppId}`}
                  state={{
                    app: createDelistedSoftwarePlaceholder(directOwnedAppId),
                    country: ownedAccountCountry,
                  }}
                  className="bento-btn-primary shrink-0 px-4 py-2 text-xs sm:text-sm"
                >
                  {t('search.delisted.openRecovery')}
                </Link>
              </div>
            )}

          {ownedLoading && ownedApps.length === 0 ? (
            <div className="bento-empty flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
              <Spinner />
              <p className="text-sm text-[#515154] dark:text-[#A1A1A6]">
                {t('search.purchased.loadingHint')}
              </p>
            </div>
          ) : filteredOwnedApps.length === 0 ? (
            <div className="bento-empty flex flex-col items-center justify-center px-6 py-14 text-center">
              <h3 className="mb-1.5 text-[17px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                {ownedApps.length === 0
                  ? t('search.purchased.emptyTitle')
                  : t('search.purchased.noMatchTitle')}
              </h3>
              <p className="max-w-md text-sm leading-6 text-[#515154] dark:text-[#A1A1A6]">
                {ownedApps.length === 0
                  ? t('search.purchased.emptyDesc')
                  : t('search.purchased.noMatchDesc')}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 @3xl:grid-cols-2 @3xl:gap-4">
              {filteredOwnedApps.map((item) => {
                const appFromOwned = softwareFromOwnedApp(item);
                const purchaseDateLabel = item.purchaseDate
                  ? new Date(item.purchaseDate).toLocaleDateString()
                  : '';
                return (
                  <Link
                    key={`${item.id}-${item.bundleID}`}
                    to={`/search/${item.id}`}
                    state={{
                      app: appFromOwned,
                      country: ownedAccountCountry,
                      fromOwned: true,
                    }}
                    className="bento-card flex items-center gap-3.5 p-4 transition-colors hover:border-[#0071E3]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:hover:border-[#2997FF]/35"
                  >
                    <AppIcon url="" name={appFromOwned.name} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {appFromOwned.name}
                      </p>
                      <p className="truncate font-mono text-xs text-[#515154] dark:text-[#A1A1A6]">
                        {item.bundleID || `ID ${item.id}`}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[#6E6E73] dark:text-[#A1A1A6]">
                        {item.version && (
                          <span className="rounded-full bg-[#F5F5F7] px-2 py-0.5 font-medium tabular-nums text-[#1D1D1F] dark:bg-[#2C2C2E] dark:text-[#F5F5F7]">
                            v{item.version}
                          </span>
                        )}
                        <span className="rounded-full bg-[#0071E3]/[0.08] px-2 py-0.5 font-mono text-[11px] text-[#0062C7] dark:bg-[#2997FF]/[0.14] dark:text-[#2997FF]">
                          #{item.id}
                        </span>
                        {purchaseDateLabel && (
                          <span className="tabular-nums">
                            · {purchaseDateLabel}
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-lg text-[#0071E3] dark:bg-[#2C2C2E] dark:text-[#2997FF]"
                      aria-hidden="true"
                    >
                      ›
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
}
