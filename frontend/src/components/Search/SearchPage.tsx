import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import AppIcon from '../common/AppIcon';
import CountrySelect from '../common/CountrySelect';
import { useSearch } from '../../hooks/useSearch';
import { useAccounts } from '../../hooks/useAccounts';
import { useSettingsStore } from '../../store/settings';
import { useToastStore } from '../../store/toast';
import { countryCodeMap, storeIdToCountry } from '../../apple/config';

export default function SearchPage() {
  const { t } = useTranslation();
  const { defaultCountry, defaultEntity } = useSettingsStore();
  const { accounts } = useAccounts();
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
    search(term.trim(), activeCountry, activeEntity);
  }

  return (
    <PageContainer title={t('search.title')}>
      <form
        onSubmit={handleSubmit}
        className="bento-card mb-6 space-y-3.5 p-4 sm:p-5"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={term}
            onChange={(e) => setSearchParam({ term: e.target.value })}
            placeholder={t('search.placeholder')}
            className="bento-field flex-1 px-4 py-2.5 text-[15px] placeholder:text-[#86868B] transition-colors"
          />
          <button
            type="submit"
            disabled={loading || !term.trim()}
            className="bento-btn-primary whitespace-nowrap px-6 py-2.5 text-[15px] transition-colors disabled:cursor-not-allowed"
          >
            {loading ? t('search.searching') : t('search.button')}
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 border-t border-black/[0.06] pt-3.5 dark:border-white/[0.08] sm:grid-cols-2">
          <CountrySelect
            value={activeCountry}
            onChange={(c) => setSearchParam({ country: c })}
            availableCountryCodes={availableCountryCodes}
            allCountryCodes={allCountryCodes}
            className="w-full truncate"
          />
          <select
            value={activeEntity}
            onChange={(e) => setSearchParam({ entity: e.target.value })}
            aria-label={t('settings.defaults.entity')}
            className="bento-field w-full truncate px-3.5 py-2.5 text-[15px] transition-colors"
          >
            <option value="iPhone">iPhone</option>
            <option value="iPad">iPad</option>
            <option value="macSoftware">Mac</option>
          </select>
        </div>
      </form>

      {results.length === 0 && !loading && !error && (
        <div className="bento-empty flex flex-col items-center justify-center px-6 py-16 text-center">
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
    </PageContainer>
  );
}
