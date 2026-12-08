import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageContainer from '../Layout/PageContainer';
import Spinner from '../common/Spinner';
import { useAccounts } from '../../hooks/useAccounts';
import { useToastStore } from '../../store/toast';
import { authenticate, AuthenticationError } from '../../apple/authenticate';
import { getErrorMessage } from '../../utils/error';
import { generateDeviceId, normalizeDeviceId } from '../../apple/config';
import type { Cookie } from '../../types';

export default function AddAccountForm() {
  const navigate = useNavigate();
  const { addAccount } = useAccounts();
  const { t } = useTranslation();
  const addToast = useToastStore((s) => s.addToast);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [deviceId, setDeviceId] = useState(() => generateDeviceId());
  const [needsCode, setNeedsCode] = useState(false);
  const [authCookies, setAuthCookies] = useState<Cookie[]>([]);
  const [loading, setLoading] = useState(false);
  const inputClassName =
    'bento-field block w-full min-w-0 max-w-full px-3.5 py-2.5 text-[15px] transition-colors disabled:cursor-not-allowed disabled:opacity-55';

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
        'native',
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
      <div className="max-w-[42rem]">
        <form onSubmit={handleSubmit} className="space-y-5">
          <section className="bento-card space-y-5 p-5 sm:p-7">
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
              <div className="flex items-center gap-2">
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
                  className="bento-btn-secondary shrink-0 whitespace-nowrap px-4 py-2.5 text-xs transition-colors sm:text-sm"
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

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <button
              type="submit"
              disabled={loading || (needsCode && !/^\d{6}$/.test(code))}
              className="bento-btn-primary min-w-0 gap-2 px-5 py-2.5 text-sm transition-colors disabled:cursor-not-allowed sm:px-6 sm:text-[15px]"
            >
              {loading && <Spinner />}
              <span className="truncate">
                {needsCode
                  ? t('accounts.addForm.verify')
                  : t('accounts.addForm.signIn')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/accounts')}
              disabled={loading}
              className="bento-btn-secondary min-w-0 px-5 py-2.5 text-sm transition-colors sm:text-[15px]"
            >
              <span className="truncate">{t('accounts.addForm.cancel')}</span>
            </button>
          </div>
        </form>
      </div>
    </PageContainer>
  );
}
