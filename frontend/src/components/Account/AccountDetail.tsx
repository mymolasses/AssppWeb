import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import Spinner from '../common/Spinner';
import Alert from '../common/Alert';
import { useAccounts } from '../../hooks/useAccounts';
import { useToastStore } from '../../store/toast';
import { authenticate, AuthenticationError } from '../../apple/authenticate';
import { getErrorMessage } from '../../utils/error';
import {
  generateDeviceId,
  normalizeDeviceId,
  storeIdToCountry,
} from '../../apple/config';
import type { Cookie } from '../../types';

export default function AccountDetail() {
  const { email } = useParams<{ email: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const {
    accounts,
    loading: storeLoading,
    loadAccounts,
    updateAccount,
    removeAccount,
  } = useAccounts();
  const addToast = useToastStore((s) => s.addToast);

  const [showDelete, setShowDelete] = useState(false);
  const [reauthing, setReauthing] = useState(false);
  const [reauthCode, setReauthCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [freshReauth, setFreshReauth] = useState(false);
  const [reauthError, setReauthError] = useState('');
  const [authCookies, setAuthCookies] = useState<Cookie[] | undefined>();
  const [authDeviceId, setAuthDeviceId] = useState<string | undefined>();

  useEffect(() => {
    loadAccounts();
    setAuthCookies(undefined);
    setAuthDeviceId(undefined);
    setNeedsCode(false);
    setReauthCode('');
    setFreshReauth(false);
    setReauthError('');
  }, [loadAccounts, email]);

  const decodedEmail = email ? decodeURIComponent(email) : '';
  const account = accounts.find((a) => a.email === decodedEmail);

  if (storeLoading) {
    return (
      <PageContainer title={t('accounts.title')}>
        <div className="text-center text-gray-500 py-12">{t('loading')}</div>
      </PageContainer>
    );
  }

  if (!account) {
    return (
      <PageContainer title={t('accounts.title')}>
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">{t('accounts.detail.notFound')}</p>
          <button
            onClick={() => navigate('/accounts')}
            className="text-blue-600 hover:text-blue-700 font-medium"
          >
            {t('accounts.detail.back')}
          </button>
        </div>
      </PageContainer>
    );
  }

  async function handleReauth() {
    if (!account || reauthing || (needsCode && !/^\d{6}$/.test(reauthCode))) return;
    const currentAccount = account;
    setReauthing(true);
    setReauthError('');

    const normalizedDeviceId = normalizeDeviceId(
      account.deviceIdentifier || '',
    );
    const deviceId = authDeviceId || (
      /^[a-f0-9]{12}$/.test(normalizedDeviceId)
        ? normalizedDeviceId
        : generateDeviceId()
    );
    setAuthDeviceId(deviceId);

    async function authenticateAndSave(
      cookies: typeof currentAccount.cookies,
      code?: string,
    ) {
      const updated = await authenticate(
        currentAccount.email,
        currentAccount.password,
        code,
        cookies,
        deviceId,
        'native',
        currentAccount.nativeState,
      );
      await updateAccount(updated);
      setNeedsCode(false);
      setReauthCode('');
      setFreshReauth(false);
      setAuthCookies(undefined);
      setAuthDeviceId(undefined);
      addToast(t('accounts.detail.reauthSuccess'), 'success');
    }

    try {
      await authenticateAndSave(
        authCookies ?? (freshReauth ? [] : account.cookies),
        needsCode && reauthCode ? reauthCode : undefined,
      );
    } catch (err) {
      if (err instanceof AuthenticationError && err.cookies) {
        setAuthCookies(err.cookies);
      }
      if (err instanceof AuthenticationError && err.codeRequired) {
        setNeedsCode(true);
        setReauthCode('');
        setReauthError(err.message);
        addToast(err.message, 'error');
      } else if (
        err instanceof AuthenticationError &&
        !freshReauth &&
        !needsCode &&
        account.cookies.length > 0
      ) {
        setFreshReauth(true);
        setAuthCookies([]);
        try {
          // Cached-session failure: immediately make one clean-login attempt.
          addToast(t('accounts.detail.reauthRetrying'), 'info');
          await authenticateAndSave([]);
        } catch (freshError) {
          if (freshError instanceof AuthenticationError && freshError.cookies) {
            setAuthCookies(freshError.cookies);
          }
          if (
            freshError instanceof AuthenticationError &&
            freshError.codeRequired
          ) {
            setFreshReauth(true);
            setNeedsCode(true);
            setReauthCode('');
            setReauthError(freshError.message);
            addToast(freshError.message, 'error');
          } else {
            setReauthError(
              getErrorMessage(freshError, t('accounts.detail.reauthFailed')),
            );
            addToast(
              getErrorMessage(freshError, t('accounts.detail.reauthFailed')),
              'error',
            );
          }
        }
      } else {
        setReauthError(getErrorMessage(err, t('accounts.detail.reauthFailed')));
        addToast(
          getErrorMessage(err, t('accounts.detail.reauthFailed')),
          'error',
        );
      }
    } finally {
      setReauthing(false);
    }
  }

  async function handleDelete() {
    if (!account) return;
    await removeAccount(account.email);
    addToast(t('accounts.detail.deleteSuccess'), 'success');
    navigate('/accounts');
  }

  const countryCode = storeIdToCountry(account.store);
  const displayRegion = countryCode
    ? `${t(`countries.${countryCode}`, countryCode)} (${account.store})`
    : account.store;

  return (
    <PageContainer title={t('accounts.detail.title')}>
      <div className="space-y-4 @3xl:space-y-6">
        <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-12 @3xl:gap-6">
          <section className="bento-card p-5 sm:p-6 @3xl:col-span-7">
            <div className="mb-5 flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0071E3]/[0.1] text-lg font-semibold text-[#0062C7] dark:bg-[#2997FF]/[0.16] dark:text-[#2997FF]">
                {(account.firstName || account.email).charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-[17px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {account.firstName} {account.lastName}
                </h2>
                <p className="truncate text-sm text-[#515154] dark:text-[#A1A1A6]">
                  {account.email}
                </p>
              </div>
            </div>
            <dl className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              <DetailRow
                label={t('authMode.label')}
                value={account.authMethod ? t('authMode.' + account.authMethod) : t('authMode.native')}
              />
              <DetailRow
                label={t('accounts.detail.name')}
                value={`${account.firstName} ${account.lastName}`}
              />
              <DetailRow
                label={t('accounts.detail.email')}
                value={account.email}
              />
              <DetailRow
                label={t('accounts.detail.appleId')}
                value={account.appleId || account.email}
              />
              <DetailRow
                label={t('accounts.detail.storeRegion')}
                value={displayRegion}
              />
            </dl>
          </section>

          <section className="bento-card flex flex-col justify-between p-5 sm:p-6 @3xl:col-span-5">
            <dl className="space-y-3">
              <IdentifierTile
                label={t('accounts.detail.dsid')}
                value={account.directoryServicesIdentifier}
              />
              <IdentifierTile
                label={t('accounts.detail.deviceId')}
                value={account.deviceIdentifier}
              />
              {account.pod && (
                <IdentifierTile
                  label={t('accounts.detail.pod')}
                  value={account.pod}
                />
              )}
            </dl>
          </section>
        </div>

        {reauthError && <Alert type="error">{reauthError}</Alert>}

        <section className="bento-card space-y-4 p-5 sm:p-6">
          {needsCode && (
            <div>
              <label
                htmlFor="reauth-code"
                className="mb-1.5 block text-sm font-medium text-[#515154] dark:text-[#D1D1D6]"
              >
                {t('accounts.detail.code')}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="reauth-code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={reauthCode}
                  onChange={(e) => setReauthCode(e.target.value.replace(/\s/g, ''))}
                  disabled={reauthing}
                  placeholder="000000"
                  className="bento-field w-full min-w-0 flex-1 px-3.5 py-2.5 font-mono text-base tabular-nums transition-colors disabled:opacity-55"
                  autoFocus
                />
                <button
                  onClick={handleReauth}
                  disabled={reauthing || !/^\d{6}$/.test(reauthCode)}
                  className="bento-btn-primary shrink-0 gap-2 px-5 py-2.5 text-sm transition-colors disabled:cursor-not-allowed"
                >
                  {reauthing && <Spinner />}
                  {t('accounts.detail.verify')}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3">
            <button
              onClick={handleReauth}
              disabled={reauthing || needsCode}
              className="bento-btn-primary min-w-0 gap-1.5 px-2.5 py-2.5 text-xs transition-colors disabled:cursor-not-allowed sm:gap-2 sm:px-5 sm:text-sm"
            >
              {reauthing && <Spinner />}
              <span className="truncate">{t('accounts.detail.reauth')}</span>
            </button>

            <button
              onClick={() => navigate('/accounts')}
              className="bento-btn-secondary min-w-0 px-2.5 py-2.5 text-xs transition-colors sm:px-5 sm:text-sm"
            >
              <span className="truncate">{t('accounts.detail.back')}</span>
            </button>

            <button
              onClick={() => setShowDelete((prev) => !prev)}
              className="inline-flex min-h-11 min-w-0 items-center justify-center rounded-full border border-red-500/25 bg-red-50/70 px-2.5 py-2.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-100/80 sm:ml-auto sm:px-5 sm:text-sm dark:border-red-500/30 dark:bg-red-950/35 dark:text-red-400 dark:hover:bg-red-950/60"
            >
              <span className="truncate">{t('accounts.detail.delete')}</span>
            </button>
          </div>

          {showDelete && (
            <div className="bento-subcard flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs font-medium text-[#515154] sm:text-sm dark:text-[#D1D1D6]">
                {t('accounts.detail.areYouSure')}
              </span>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <button
                  onClick={() => setShowDelete(false)}
                  className="bento-btn-secondary min-h-10 px-4 py-2 text-xs transition-colors sm:text-sm"
                >
                  {t('accounts.detail.cancel')}
                </button>
                <button
                  onClick={handleDelete}
                  className="inline-flex min-h-10 items-center justify-center rounded-full bg-red-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-red-700 sm:text-sm"
                >
                  {t('accounts.detail.confirmDelete')}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </PageContainer>
  );
}

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="py-3 first:pt-0 last:pb-0 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
      <dt className="shrink-0 text-sm font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
        {label}
      </dt>
      <dd className={`mt-0.5 break-all text-sm text-[#1D1D1F] dark:text-[#F5F5F7] sm:mt-0 sm:text-right ${mono ? 'font-mono tabular-nums' : ''}`}>
        {value || '--'}
      </dd>
    </div>
  );
}

function IdentifierTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="bento-subcard px-4 py-3">
      <dt className="text-xs font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
        {label}
      </dt>
      <dd className="mt-1 break-all font-mono text-sm font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
        {value || '--'}
      </dd>
    </div>
  );
}
