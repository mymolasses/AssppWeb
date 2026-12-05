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
      <div className="space-y-5 pb-4 @3xl:space-y-6">
        <div className="grid grid-cols-1 gap-5 @3xl:grid-cols-12 @3xl:gap-6">
          <section className="bento-card-ink flex min-h-[260px] flex-col justify-between p-7 sm:p-9 @3xl:col-span-7">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.1] px-3.5 py-1 text-xs font-medium tracking-wide text-white/80 tabular-nums ring-1 ring-white/[0.12]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#2997FF]" />
                App Store · AssppWeb v{APP_VERSION}
              </span>
              <h1 className="mt-5 text-[1.875rem] font-bold leading-[1.1] tracking-[-0.035em] text-white sm:text-[2.375rem]">
                {t('home.welcome')}
              </h1>
              <p className="mt-3 max-w-lg text-[15px] leading-[1.6] text-white/70">
                {t('home.subtitle')}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={primaryAction.to}
                className="bento-btn-primary gap-2 px-6 py-2.5 text-[15px] transition-colors"
              >
                {primaryAction.label}
                <ArrowRightIcon />
              </Link>
              <Link
                to="/downloads"
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-white/[0.12] px-5 py-2.5 text-[15px] font-medium text-white ring-1 ring-white/[0.15] transition-colors hover:bg-white/[0.18]"
              >
                {t('home.actions.viewDownloads')}
              </Link>
            </div>
          </section>

          <section
            aria-label={t('home.welcome')}
            className="grid grid-cols-2 gap-4 @3xl:col-span-5"
          >
            <Link
              to="/accounts"
              className="bento-card-tint flex flex-col justify-between p-5 transition-colors hover:border-[#0071E3]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] sm:p-6"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0071E3] text-white shadow-sm">
                <AccountGlyph className="h-5 w-5" />
              </div>
              <div className="mt-6">
                <p className="text-[2.25rem] font-bold leading-none tracking-[-0.03em] tabular-nums text-[#004999] dark:text-[#7EB8FF]">
                  {stats.accounts}
                </p>
                <p className="mt-2 truncate text-[13px] font-medium text-[#005EC4]/80 dark:text-[#7EB8FF]/80">
                  {t('home.stats.accounts')}
                </p>
              </div>
            </Link>

            <Link
              to="/downloads"
              className="bento-card flex flex-col justify-between p-5 transition-colors hover:border-[#0071E3]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] sm:p-6"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F2F2F5] text-[#1D1D1F] dark:bg-[#27272A] dark:text-[#F5F5F7]">
                <DownloadGlyph className="h-5 w-5" />
              </div>
              <div className="mt-6">
                <p className="text-[2.25rem] font-bold leading-none tracking-[-0.03em] tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {stats.downloads}
                </p>
                <p className="mt-2 truncate text-[13px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                  {t('home.stats.downloads')}
                </p>
              </div>
            </Link>

            <Link
              to="/downloads"
              className="bento-card col-span-2 flex items-center justify-between gap-4 px-6 py-5 transition-colors hover:border-[#0071E3]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]"
            >
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/[0.12] text-emerald-700 dark:bg-emerald-400/[0.16] dark:text-emerald-300">
                  <PackageGlyph className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-[13px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
                    {t('home.stats.packages')}
                  </p>
                  <p className="mt-0.5 text-[1.75rem] font-bold leading-none tracking-[-0.03em] tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {stats.packages}
                  </p>
                </div>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F2F2F5] text-[#6E6E73] dark:bg-[#27272A] dark:text-[#A1A1A6]">
                <ArrowRightIcon />
              </span>
            </Link>
          </section>
        </div>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 @3xl:grid-cols-12 @3xl:gap-6">
          <ActionTile
            to="/accounts/add"
            icon={<AccountGlyph className="h-5 w-5" />}
            iconClassName="bg-[#0071E3] text-white"
            title={t('home.actions.addAccount')}
            description={t('home.actions.addAccountDesc')}
          />
          <ActionTile
            to="/search"
            icon={<SearchGlyph className="h-5 w-5" />}
            iconClassName="bg-[#FF9500] text-white"
            title={t('home.actions.searchApps')}
            description={t('home.actions.searchAppsDesc')}
          />
          <ActionTile
            to="/downloads"
            icon={<DownloadGlyph className="h-5 w-5" />}
            iconClassName="bg-[#34C759] text-white"
            title={t('home.actions.viewDownloads')}
            description={t('home.actions.viewDownloadsDesc')}
          />
        </section>
      </div>
    </PageContainer>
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
          className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm ${iconClassName}`}
        >
          {icon}
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F2F2F5] text-[#6E6E73] transition-colors group-hover:bg-[#1D1D1F] group-hover:text-white dark:bg-[#27272A] dark:text-[#A1A1A6] dark:group-hover:bg-white dark:group-hover:text-[#1D1D1F]">
          <ArrowRightIcon />
        </span>
      </div>
      <div className="mt-auto pt-7">
        <h2 className="text-[18px] font-semibold leading-[1.25] tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
          {title}
        </h2>
        <p className="mt-1.5 text-[14px] leading-[1.5] text-[#6E6E73] dark:text-[#A1A1A6]">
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
    <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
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
    <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.35-4.35m0 0A7.5 7.5 0 1 0 6.05 6.05a7.5 7.5 0 0 0 10.6 10.6Z" />
    </svg>
  );
}

function DownloadGlyph({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4.5 19.5h15" />
    </svg>
  );
}

function PackageGlyph({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m21 8.25-9-5.25-9 5.25m18 0-9 5.25m9-5.25v7.5L12 21m0-7.5L3 8.25m9 5.25V21M3 8.25v7.5L12 21"
      />
    </svg>
  );
}
