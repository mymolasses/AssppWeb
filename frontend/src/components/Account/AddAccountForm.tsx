import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import Spinner from '../common/Spinner';
import { useAccounts } from '../../hooks/useAccounts';
import { useToastStore } from '../../store/toast';
import { authenticate, AuthenticationError, clearAuthenticationSession } from '../../apple/authenticate';
import { getErrorMessage } from '../../utils/error';
import { generateDeviceId, normalizeDeviceId } from '../../apple/config';
import type { Cookie } from '../../types';

export default function AddAccountForm() {
  const navigate = useNavigate();
  const { addAccount } = useAccounts();
  const { t } = useTranslation();
  const addToast = useToastStore((s) => s.addToast);

  const [authMethod, setAuthMethod] = useState<'browser' | 'native'>('browser');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [deviceId, setDeviceId] = useState(() => generateDeviceId());
  const [needsCode, setNeedsCode] = useState(false);
  const [authCookies, setAuthCookies] = useState<Cookie[]>([]);
  const [loading, setLoading] = useState(false);
  const inputClassName =
    'block min-h-11 w-full min-w-0 max-w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2 text-base text-gray-900 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:border-blue-400 dark:focus:bg-gray-900';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || (needsCode && !/^\d{6}$/.test(code))) return;
    setLoading(true);

    try {
      const cleanedDeviceId = normalizeDeviceId(deviceId);
      setDeviceId(cleanedDeviceId);

      const account = await authenticate(
        email,
        password,
        needsCode && code ? code : undefined,
        authCookies,
        cleanedDeviceId,
        authMethod,
      );
      await addAccount(account);
      addToast(t('accounts.addForm.addSuccess'), 'success');
      navigate('/accounts');
    } catch (err) {
      if (err instanceof AuthenticationError && err.cookies) {
        setAuthCookies(err.cookies);
      }
      if (err instanceof AuthenticationError && err.codeRequired) {
        setNeedsCode(true);
        setCode('');
        addToast(err.message, 'error');
      } else {
        addToast(
          getErrorMessage(err, t('accounts.addForm.authFailed')),
          'error',
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageContainer title={t('accounts.addForm.title')}>
      <div className="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="space-y-5 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 sm:p-6">
            <div>
              <label htmlFor="auth-method" className="mb-1 block text-sm font-medium">{t('authMode.label')}</label>
              <select id="auth-method" value={authMethod} disabled={loading || needsCode}
                className={inputClassName} onChange={(e) => {
                  clearAuthenticationSession(deviceId);
                  setAuthMethod(e.target.value as 'browser' | 'native');
                  setAuthCookies([]); setNeedsCode(false); setCode('');
                }}>
                <option value="browser">{t('authMode.browser')}</option>
                <option value="native">{t('authMode.native')}</option>
              </select>
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{t('authMode.help')}</p>
            </div>
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                {t('accounts.addForm.email')}
              </label>
              <input
                id="email"
                type="text"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setAuthCookies([]);
                  setNeedsCode(false);
                  setCode('');
                }}
                disabled={loading}
                placeholder={t('accounts.addForm.emailPlaceholder')}
                className={inputClassName}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                {t('accounts.addForm.password')}
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setAuthCookies([]);
                  setNeedsCode(false);
                  setCode('');
                }}
                disabled={loading}
                className={inputClassName}
              />
            </div>

            <div>
              <label
                htmlFor="deviceId"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                {t('accounts.addForm.deviceId')}
              </label>
              <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                <input
                  id="deviceId"
                  type="text"
                  required
                  value={deviceId}
                  onChange={(e) => setDeviceId(e.target.value)}
                  disabled={loading || needsCode}
                  className={`${inputClassName} min-w-0 flex-1 font-mono`}
                />
                <button
                  type="button"
                  onClick={() => setDeviceId(generateDeviceId())}
                  disabled={loading || needsCode}
                  className="min-h-11 w-full shrink-0 whitespace-normal rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:whitespace-nowrap dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
                >
                  {t('accounts.addForm.randomize')}
                </button>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                {t('accounts.addForm.deviceIdHelp')}
              </p>
            </div>

            {needsCode && (
              <div>
                <label
                  htmlFor="code"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                >
                  {t('accounts.addForm.code')}
                </label>
                <input
                  id="code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))}
                  disabled={loading}
                  placeholder={t('accounts.addForm.codePlaceholder')}
                  className={inputClassName}
                  autoFocus
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {t('accounts.addForm.codeHelp')}
                </p>
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="submit"
              disabled={loading || (needsCode && !/^\d{6}$/.test(code))}
              className="flex min-h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading && <Spinner />}
              {needsCode
                ? t('accounts.addForm.verify')
                : t('accounts.addForm.signIn')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/accounts')}
              disabled={loading}
              className="min-h-10 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              {t('accounts.addForm.cancel')}
            </button>
          </div>
        </form>
      </div>
    </PageContainer>
  );
}
