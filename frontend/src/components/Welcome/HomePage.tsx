import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import { useAccounts } from '../../hooks/useAccounts';
import { apiGet } from '../../api/client';
import { accountHash } from '../../utils/account';
import { APP_VERSION } from '../../utils/appVersion';

interface Stats {
  accounts: number;
  downloads: number;
  packages: number;
}

export default function HomePage() {
  const { t } = useTranslation();
  const { accounts } = useAccounts();
  const [stats, setStats] = useState<Stats>({
    accounts: 0,
    downloads: 0,
    packages: 0,
  });

  useEffect(() => {
    setStats((prev) => ({ ...prev, accounts: accounts.length }));

    let cancelled = false;

    (async () => {
      const hashes = await Promise.all(accounts.map((a) => accountHash(a)));
      if (cancelled) return;

      const params = new URLSearchParams({
        accountHashes: hashes.join(','),
      });

      const [downloads, packages] = await Promise.all([
        apiGet<any[]>(`/api/downloads?${params}`).catch(() => []),
        apiGet<any[]>(`/api/packages?${params}`).catch(() => []),
      ]);

      if (cancelled) return;

      setStats((prev) => ({
        ...prev,
        downloads: Array.isArray(downloads) ? downloads.length : 0,
        packages: Array.isArray(packages) ? packages.length : 0,
      }));
    })();

    return () => {
      cancelled = true;
    };
  }, [accounts]);

  const primaryAction =
    accounts.length === 0
      ? {
          to: '/accounts/add',
          label: t('home.actions.addAccount'),
        }
      : {
          to: '/search',
          label: t('home.actions.searchApps'),
        };

  return (
    <PageContainer>
      <div className="space-y-4 pb-4 @3xl:space-y-6">
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12 @3xl:gap-6">
          <section className="bento-card flex flex-col justify-between p-6 sm:p-8 @3xl:col-span-8">
            <div className="max-w-xl">
              <p className="text-xs font-medium tracking-wide text-[#6E6E73] tabular-nums dark:text-[#A1A1A6]">
                App Store · AssppWeb v{APP_VERSION}
              </p>
              <h1 className="mt-3 text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[2.125rem]">
                {t('home.welcome')}
              </h1>
              <p className="mt-3 text-[15px] leading-[1.55] text-[#515154] dark:text-[#D1D1D6]">
                {t('home.subtitle')}
              </p>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to={primaryAction.to}
                className="bento-btn-primary gap-2 px-6 py-2.5 text-[15px] transition-colors"
              >
                {primaryAction.label}
                <ArrowRightIcon />
              </Link>
              <Link
                to="/downloads"
                className="bento-btn-secondary px-5 py-2.5 text-[15px] transition-colors"
              >
                {t('home.actions.viewDownloads')}
              </Link>
            </div>
          </section>

          <section
            aria-label={t('home.welcome')}
            className="grid grid-cols-1 gap-3 sm:grid-cols-3 @3xl:col-span-4 @3xl:grid-cols-1"
          >
            <StatTile
              to="/accounts"
              icon={<AccountGlyph className="h-5 w-5" />}
              iconClassName="bg-[#0071E3]/[0.1] text-[#0071E3] dark:bg-[#2997FF]/[0.16] dark:text-[#2997FF]"
              label={t('home.stats.accounts')}
              value={stats.accounts}
            />
            <StatTile
              to="/downloads"
              icon={<DownloadGlyph className="h-5 w-5" />}
              iconClassName="bg-[#F5F5F7] text-[#1D1D1F] dark:bg-[#2C2C2E] dark:text-[#F5F5F7]"
              label={t('home.stats.downloads')}
              value={stats.downloads}
            />
            <StatTile
              to="/downloads"
              icon={<PackageGlyph className="h-5 w-5" />}
              iconClassName="bg-emerald-500/[0.12] text-emerald-700 dark:bg-emerald-400/[0.16] dark:text-emerald-300"
              label={t('home.stats.packages')}
              value={stats.packages}
            />
          </section>
        </div>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 @3xl:grid-cols-12 @3xl:gap-6">
          <ActionTile
            to="/accounts/add"
            icon={<AccountGlyph className="h-5 w-5" />}
            iconClassName="bg-[#0071E3]/[0.1] text-[#0071E3] dark:bg-[#2997FF]/[0.16] dark:text-[#2997FF]"
            title={t('home.actions.addAccount')}
            description={t('home.actions.addAccountDesc')}
          />
          <ActionTile
            to="/search"
            icon={<SearchGlyph className="h-5 w-5" />}
            iconClassName="bg-amber-500/[0.12] text-amber-700 dark:bg-amber-400/[0.16] dark:text-amber-300"
            title={t('home.actions.searchApps')}
            description={t('home.actions.searchAppsDesc')}
          />
          <ActionTile
            to="/downloads"
            icon={<DownloadGlyph className="h-5 w-5" />}
            iconClassName="bg-emerald-500/[0.12] text-emerald-700 dark:bg-emerald-400/[0.16] dark:text-emerald-300"
            title={t('home.actions.viewDownloads')}
            description={t('home.actions.viewDownloadsDesc')}
          />
        </section>
      </div>
    </PageContainer>
  );
}

function StatTile({
  to,
  icon,
  iconClassName,
  label,
  value,
}: {
  to: string;
  icon: ReactNode;
  iconClassName: string;
  label: string;
  value: number;
}) {
  return (
    <Link
      to={to}
      className="bento-card flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:border-[#0071E3]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:hover:border-[#2997FF]/35"
    >
      <div className="min-w-0">
        <p className="truncate text-[13px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
          {label}
        </p>
        <p className="mt-0.5 text-[1.75rem] font-semibold leading-tight tracking-tight tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
          {value}
        </p>
      </div>
      <div
        aria-hidden="true"
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${iconClassName}`}
      >
        {icon}
      </div>
    </Link>
  );
}

function ActionTile({
  to,
  icon,
  iconClassName,
  title,
  description,
}: {
  to: string;
  icon: ReactNode;
  iconClassName: string;
  title: string;
  description: string;
}) {
  return (
    <Link
      to={to}
      className="bento-card group flex min-h-44 flex-col p-6 transition-colors hover:border-[#0071E3]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:hover:border-[#2997FF]/35 @3xl:col-span-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div
          aria-hidden="true"
          className={`flex h-11 w-11 items-center justify-center rounded-2xl ${iconClassName}`}
        >
          {icon}
        </div>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F7] text-[#6E6E73] transition-colors group-hover:bg-[#0071E3] group-hover:text-white dark:bg-[#2C2C2E] dark:text-[#A1A1A6] dark:group-hover:bg-[#2997FF] dark:group-hover:text-black">
          <ArrowRightIcon />
        </span>
      </div>
      <div className="mt-auto pt-6">
        <h2 className="text-[17px] font-semibold leading-[1.3] tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
          {title}
        </h2>
        <p className="mt-1.5 text-[14px] leading-[1.45] text-[#515154] dark:text-[#A1A1A6]">
          {description}
        </p>
      </div>
    </Link>
  );
}

function ArrowRightIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="m9 18 6-6-6-6" />
    </svg>
  );
}

function AccountGlyph({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.5 20.12a7.5 7.5 0 0 1 15 0A17.93 17.93 0 0 1 12 21.75a17.93 17.93 0 0 1-7.5-1.63Z"
      />
    </svg>
  );
}

function SearchGlyph({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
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
  );
}

function DownloadGlyph({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4.5 19.5h15" />
    </svg>
  );
}

function PackageGlyph({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.8}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m21 8.25-9-5.25-9 5.25m18 0-9 5.25m9-5.25v7.5L12 21m0-7.5L3 8.25m9 5.25V21M3 8.25v7.5L12 21"
      />
    </svg>
  );
}
