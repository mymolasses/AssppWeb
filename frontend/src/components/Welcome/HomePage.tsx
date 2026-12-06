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

interface QuickLink {
  name: string;
  url: string;
  group?: string;
  desc?: string;
  icon?: string;
}

export default function HomePage() {
  const { t } = useTranslation();
  const { accounts } = useAccounts();
  const [stats, setStats] = useState<Stats>({
    accounts: 0,
    downloads: 0,
    packages: 0,
  });
  const [quickLinks, setQuickLinks] = useState<QuickLink[]>([]);

  useEffect(() => {
    let cancelled = false;
    apiGet<{ quickLinks?: QuickLink[] }>('/api/settings')
      .then((res) => {
        if (!cancelled && Array.isArray(res?.quickLinks)) {
          setQuickLinks(res.quickLinks);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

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

        {quickLinks.length > 0 && (
          <section aria-label="Tunnel Services" className="space-y-4 pt-2">
            <div className="flex items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-[#F38020]" aria-hidden="true" />
                <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Cloudflare Tunnel
                </h2>
              </div>
              <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-medium tabular-nums text-[#6E6E73] ring-1 ring-black/[0.06] dark:bg-[#18181B] dark:text-[#A1A1A6] dark:ring-white/[0.08]">
                {quickLinks.length}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 @3xl:grid-cols-3">
              {quickLinks.map((link) => (
                <QuickLinkTile key={link.url} link={link} />
              ))}
            </div>
          </section>
        )}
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

const quickLinkTone: Record<string, string> = {
  car: 'bg-[#E11D48] text-white',
  chart: 'bg-[#F97316] text-white',
  bolt: 'bg-[#0071E3] text-white',
  wifi: 'bg-[#0EA5E9] text-white',
  shield: 'bg-[#10B981] text-white',
  home: 'bg-[#6366F1] text-white',
};

function QuickLinkTile({ link }: { link: QuickLink }) {
  let host = link.url;
  try {
    host = new URL(link.url).hostname;
  } catch {
    // keep raw url fallback
  }
  const tone = (link.icon && quickLinkTone[link.icon]) || 'bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F]';

  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      className="bento-card group flex min-h-40 flex-col justify-between p-5 transition-colors hover:border-[#0071E3]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] dark:hover:border-[#2997FF]/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div
          aria-hidden="true"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm ${tone}`}
        >
          <QuickLinkGlyph kind={link.icon} />
        </div>
        <div className="flex items-center gap-2">
          {link.group && (
            <span className="rounded-full bg-[#F2F2F5] px-2.5 py-1 text-[11px] font-medium text-[#515154] dark:bg-[#27272A] dark:text-[#D1D1D6]">
              {link.group}
            </span>
          )}
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F2F5] text-[#6E6E73] transition-colors group-hover:bg-[#0071E3] group-hover:text-white dark:bg-[#27272A] dark:text-[#A1A1A6] dark:group-hover:bg-[#2997FF] dark:group-hover:text-black">
            <ExternalArrowIcon />
          </span>
        </div>
      </div>

      <div className="mt-5">
        <h3 className="truncate text-[16px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
          {link.name}
        </h3>
        {link.desc && (
          <p className="mt-1 line-clamp-1 text-[13px] text-[#6E6E73] dark:text-[#A1A1A6]">
            {link.desc}
          </p>
        )}
        <p className="mt-2 truncate font-mono text-[11px] text-[#86868B] dark:text-[#71717A]">
          {host}
        </p>
      </div>
    </a>
  );
}

function ExternalArrowIcon() {
  return (
    <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 17 17 7m0 0H9m8 0v8" />
    </svg>
  );
}

function QuickLinkGlyph({ kind }: { kind?: string }) {
  switch (kind) {
    case 'chart':
      return (
        <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" />
        </svg>
      );
    case 'bolt':
      return (
        <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m3.75 13.5 10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75Z" />
        </svg>
      );
    case 'wifi':
      return (
        <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.288 15.038a5.25 5.25 0 0 1 7.424 0M5.106 11.856c3.807-3.808 9.98-3.808 13.788 0M1.924 8.674c5.565-5.565 14.587-5.565 20.152 0M12.53 18.22l-.53.53-.53-.53a.75.75 0 0 1 1.06 0Z" />
        </svg>
      );
    case 'shield':
      return (
        <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
        </svg>
      );
    case 'home':
      return (
        <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
        </svg>
      );
    case 'car':
      return (
        <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 0 1-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 0 0-3.213-9.193 2.056 2.056 0 0 0-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 0 0-10.026 0 1.106 1.106 0 0 0-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12" />
        </svg>
      );
    default:
      return (
        <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582m15.686 0A11.953 11.953 0 0 1 12 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0 1 21 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0 1 12 16.5a17.92 17.92 0 0 1-8.716-2.247m0 0A8.966 8.966 0 0 1 3 12c0-1.264.26-2.466.732-3.558" />
        </svg>
      );
  }
}
