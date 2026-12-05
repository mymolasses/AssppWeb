import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import { useAccountsStore } from '../../store/accounts';
import { storeIdToCountry } from '../../apple/config';

export default function AccountList() {
  const { t } = useTranslation();
  const { accounts, loading, loadAccounts } = useAccountsStore();

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  return (
    <PageContainer
      title={t('accounts.title')}
      action={
        <Link
          to="/accounts/add"
          className="bento-btn-primary px-5 py-2 text-sm transition-colors"
        >
          {t('accounts.add')}
        </Link>
      }
    >
      {loading ? (
        <div className="py-12 text-center text-[#6E6E73] dark:text-[#A1A1A6]">
          {t('accounts.loading')}
        </div>
      ) : accounts.length === 0 ? (
        <div className="bento-empty my-4 flex flex-col items-center justify-center px-6 py-16 text-center">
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
                d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
              />
            </svg>
          </div>
          <h3 className="mb-1.5 text-[17px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            {t('accounts.empty')}
          </h3>
          <p className="mb-6 max-w-md text-[15px] leading-[1.45] text-[#515154] dark:text-[#A1A1A6]">
            {t('accounts.emptyDesc')}
          </p>
          <Link
            to="/accounts/add"
            className="bento-btn-primary gap-2 px-5 py-2.5 text-sm transition-colors"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4.5v15m7.5-7.5h-15"
              />
            </svg>
            {t('accounts.addFirst')}
          </Link>
        </div>
      ) : (
        <div className="bento-card overflow-hidden">
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {accounts.map((account) => {
              const countryCode =
                storeIdToCountry(account.store) || account.store;
              const countryName = t(`countries.${countryCode}`, countryCode);

              return (
                <NavLink
                  key={account.email}
                  to={`/accounts/${encodeURIComponent(account.email)}`}
                  className={({ isActive }) =>
                    `flex items-center gap-4 px-5 py-4 transition-colors ${
                      isActive
                        ? 'bg-[#0071E3]/[0.06] dark:bg-[#2997FF]/[0.12]'
                        : 'hover:bg-[#F5F5F7]/80 active:bg-[#EBEBEF] dark:hover:bg-white/[0.04] dark:active:bg-white/[0.07]'
                    }`
                  }
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0071E3]/[0.1] text-base font-semibold text-[#0062C7] dark:bg-[#2997FF]/[0.16] dark:text-[#2997FF]">
                    {(account.firstName || account.email)
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {account.firstName} {account.lastName}
                    </p>
                    <p className="truncate text-sm text-[#515154] dark:text-[#A1A1A6]">
                      {account.email}
                    </p>
                  </div>
                  <div
                    title={countryName}
                    className="max-w-32 shrink-0 truncate rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-medium text-[#515154] dark:bg-[#2C2C2E] dark:text-[#D1D1D6]"
                  >
                    <span className="sm:hidden">{countryCode}</span>
                    <span className="hidden truncate sm:block">
                      {countryName}
                    </span>
                  </div>
                  <span
                    className="text-xl text-[#86868B] dark:text-[#6E6E73]"
                    aria-hidden="true"
                  >
                    ›
                  </span>
                </NavLink>
              );
            })}
          </div>
        </div>
      )}
    </PageContainer>
  );
}
