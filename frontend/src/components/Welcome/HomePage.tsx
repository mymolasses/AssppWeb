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
      <div className="space-y-6 pb-4">
        <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900 sm:p-8">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/70 dark:text-blue-300">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                <span className="tabular-nums">App Store · AssppWeb v{APP_VERSION}</span>
              </div>
              <h1 className="text-2xl font-semibold leading-tight tracking-[-0.025em] text-gray-900 dark:text-white sm:text-3xl">
                {t('home.welcome')}
              </h1>
              <p className="mt-3 text-sm leading-6 text-gray-600 dark:text-gray-300 sm:text-base">
                {t('home.subtitle')}
              </p>
              <Link
                to={primaryAction.to}
                className="mt-6 inline-flex min-h-10 items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:bg-blue-600 dark:hover:bg-blue-500 dark:focus-visible:ring-offset-gray-900"
              >
                {primaryAction.label}
                <ArrowRightIcon />
              </Link>
            </div>

            <div
              aria-hidden="true"
              className="hidden w-56 shrink-0 grid-cols-2 gap-3 rounded-2xl border border-gray-200/80 bg-gray-50 p-3 dark:border-gray-800 dark:bg-gray-950/60 lg:grid"
            >
              <div className="flex h-24 items-center justify-center rounded-xl border border-gray-200/70 bg-white text-blue-600 dark:border-gray-800 dark:bg-gray-900 dark:text-blue-400">
                <SearchGlyph className="h-8 w-8" />
              </div>
              <div className="flex h-24 items-center justify-center rounded-xl border border-gray-200/70 bg-white text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300">
                <AccountGlyph className="h-8 w-8" />
              </div>
              <div className="flex h-24 items-center justify-center rounded-xl border border-gray-200/70 bg-white text-emerald-600 dark:border-gray-800 dark:bg-gray-900 dark:text-emerald-400">
                <DownloadGlyph className="h-8 w-8" />
              </div>
              <div className="flex h-24 items-center justify-center rounded-xl border border-gray-200/70 bg-blue-50/70 text-xl font-semibold text-blue-700 dark:border-gray-800 dark:bg-blue-950/50 dark:text-blue-300">
                IPA
              </div>
            </div>
          </div>
        </section>

        <section aria-label={t('home.welcome')} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            to="/accounts"
            icon={<AccountGlyph className="h-5 w-5" />}
            iconClassName="bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400"
            label={t('home.stats.accounts')}
            value={stats.accounts}
          />
          <StatCard
            to="/downloads"
            icon={<DownloadGlyph className="h-5 w-5" />}
            iconClassName="bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
            label={t('home.stats.downloads')}
            value={stats.downloads}
          />
          <StatCard
            to="/downloads"
            icon={<PackageGlyph className="h-5 w-5" />}
            iconClassName="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400"
            label={t('home.stats.packages')}
            value={stats.packages}
          />
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ActionCard
            to="/accounts/add"
            icon={<AccountGlyph className="h-5 w-5" />}
            iconClassName="bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400"
            title={t('home.actions.addAccount')}
            description={t('home.actions.addAccountDesc')}
          />
          <ActionCard
            to="/search"
            icon={<SearchGlyph className="h-5 w-5" />}
            iconClassName="bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400"
            title={t('home.actions.searchApps')}
            description={t('home.actions.searchAppsDesc')}
          />
          <ActionCard
            to="/downloads"
            icon={<DownloadGlyph className="h-5 w-5" />}
            iconClassName="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400"
            title={t('home.actions.viewDownloads')}
            description={t('home.actions.viewDownloadsDesc')}
          />
        </section>
      </div>
    </PageContainer>
  );
}

function StatCard({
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
      className="rounded-xl border border-gray-200 bg-white p-5 transition-colors hover:border-blue-300 hover:bg-gray-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-700 dark:hover:bg-gray-800/40 dark:focus-visible:ring-offset-gray-950"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">{label}</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums text-gray-900 dark:text-white">{value}</p>
        </div>
        <div
          aria-hidden="true"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClassName}`}
        >
          {icon}
        </div>
      </div>
    </Link>
  );
}

function ActionCard({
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
      className="group flex min-h-40 flex-col rounded-xl border border-gray-200 bg-white p-5 transition-colors hover:border-blue-300 hover:bg-gray-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-700 dark:hover:bg-gray-800/40 dark:focus-visible:ring-offset-gray-950"
    >
      <div className="flex items-start justify-between gap-4">
        <div aria-hidden="true" className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconClassName}`}>
          {icon}
        </div>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-600 transition-colors group-hover:bg-blue-600 group-hover:text-white dark:bg-gray-800 dark:text-gray-400">
          <ArrowRightIcon />
        </span>
      </div>
      <div className="mt-auto pt-5">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">{title}</h2>
        <p className="mt-1 text-sm leading-5 text-gray-600 dark:text-gray-400">{description}</p>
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
