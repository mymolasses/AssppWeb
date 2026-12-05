import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import Spinner from '../common/Spinner';
import Alert from '../common/Alert';
import { useAccounts } from '../../hooks/useAccounts';
import { useToastStore } from '../../store/toast';
import { authenticate, AuthenticationError, clearAuthenticationSession } from '../../apple/authenticate';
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

  const [chosenMethod, setChosenMethod] = useState<'browser' | 'native'>();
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
    setChosenMethod(undefined);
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
        chosenMethod ?? currentAccount.authMethod ?? 'browser',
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
      <div className="max-w-2xl space-y-6">
        <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 sm:p-6">
          <dl className="divide-y divide-gray-100 dark:divide-gray-800">
            <DetailRow label={t('authMode.label')} value={account.authMethod ? t('authMode.' + account.authMethod) : t('authMode.browser')} />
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
            <DetailRow
              label={t('accounts.detail.dsid')}
              value={account.directoryServicesIdentifier}
              mono
            />
            <DetailRow
              label={t('accounts.detail.deviceId')}
              value={account.deviceIdentifier}
              mono
            />
            {account.pod && (
              <DetailRow label={t('accounts.detail.pod')} value={account.pod} mono />
            )}
          </dl>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 sm:p-6">
          <label htmlFor="reauth-method" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">{t('authMode.label')}</label>
          <select id="reauth-method" disabled={reauthing || needsCode} value={chosenMethod ?? account.authMethod ?? 'browser'}
            className="min-h-11 w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2 text-base text-gray-900 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-white" onChange={(e) => {
              clearAuthenticationSession(account.deviceIdentifier);
              setChosenMethod(e.target.value as 'browser' | 'native');
              setAuthCookies(undefined); setNeedsCode(false); setReauthCode(''); setFreshReauth(false);
            }}>
            <option value="browser">{t('authMode.browser')}</option>
            <option value="native">{t('authMode.native')}</option>
          </select>
          <p className="mt-2 text-xs leading-5 text-gray-600 dark:text-gray-400">{t('authMode.help')}</p>
          {!account.authMethod && <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">{t('authMode.legacy')}</p>}
        </section>
        {reauthError && <Alert type="error">{reauthError}</Alert>}
        {needsCode && (
          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 sm:p-6">
            <label
              htmlFor="reauth-code"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
            >
              {t('accounts.detail.code')}
            </label>
            <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
              <input
                id="reauth-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={reauthCode}
                onChange={(e) => setReauthCode(e.target.value.replace(/\s/g, ''))}
                disabled={reauthing}
                placeholder="000000"
                className="min-h-11 w-full min-w-0 flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2 font-mono text-base tabular-nums text-gray-900 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                autoFocus
              />
              <button
                onClick={handleReauth}
                disabled={reauthing || !/^\d{6}$/.test(reauthCode)}
                className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {reauthing && <Spinner />}
                {t('accounts.detail.verify')}
              </button>
            </div>
          </section>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleReauth}
            disabled={reauthing || needsCode}
            className="flex min-h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {reauthing && <Spinner />}
            {t('accounts.detail.reauth')}
          </button>

          {!showDelete ? (
            <button
              onClick={() => setShowDelete(true)}
              className="min-h-10 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-900/70 dark:bg-gray-900 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              {t('accounts.detail.delete')}
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {t('accounts.detail.areYouSure')}
              </span>
              <button
                onClick={handleDelete}
                className="min-h-10 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700"
              >
                {t('accounts.detail.confirmDelete')}
              </button>
              <button
                onClick={() => setShowDelete(false)}
                className="min-h-10 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                {t('accounts.detail.cancel')}
              </button>
            </div>
          )}

          <button
            onClick={() => navigate('/accounts')}
            className="ml-auto min-h-10 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            {t('accounts.detail.back')}
          </button>
        </div>
      </div>
    </PageContainer>
  );
}

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="py-3 first:pt-0 last:pb-0 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
      <dt className="shrink-0 text-sm font-medium text-gray-600 dark:text-gray-400">
        {label}
      </dt>
      <dd className={`mt-0.5 break-all text-sm text-gray-900 dark:text-white sm:mt-0 sm:text-right ${mono ? 'font-mono tabular-nums' : ''}`}>
        {value || '--'}
      </dd>
    </div>
  );
}
