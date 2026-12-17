import { useTranslation } from 'react-i18next';
import { countryCodeMap } from '../../apple/config';

export default function AppStoreLink({
  appId,
  country,
}: {
  appId: number;
  country?: string;
}) {
  const { t } = useTranslation();
  const countryCode = country?.trim().toUpperCase();
  if (
    !Number.isSafeInteger(appId) || appId <= 0 ||
    !countryCode || !countryCodeMap[countryCode]
  ) {
    return null;
  }

  const region = t(`countries.${countryCode}`, countryCode);
  const cc = countryCode.toLowerCase();
  // Keep the app ID and country inside the nested URL. An unescaped '&' would
  // turn them into resetAndRedirect parameters and lose the target app.
  const parameters = new URLSearchParams({
    dsf: countryCodeMap[countryCode],
    mt: '8',
    cc,
    url: `/WebObjects/MZStore.woa/wa/viewSoftware?mt=8&id=${appId}&cc=${cc}`,
  });
  return (
    <div className="mt-3 grid w-full min-w-0 grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-2 sm:max-w-lg">
      <a
        href={`https://itunes.apple.com/WebObjects/MZStore.woa/wa/resetAndRedirect?${parameters}`}
        title={t('search.product.openInAppStore', { region })}
        className="bento-btn-tint bento-btn-sm min-w-0 gap-1.5 px-3 transition-colors"
      >
        <span className="truncate">{t('search.product.openInAppStore', { region })}</span>
        <span aria-hidden="true" className="hidden shrink-0 sm:inline">↗</span>
      </a>
      <a
        href={`https://apps.apple.com/${cc}/app/id${appId}`}
        target="_blank"
        rel="noopener noreferrer"
        title={t('search.product.appStoreWebPage')}
        className="bento-btn-secondary bento-btn-sm min-w-0 px-3 transition-colors"
      >
        <span className="truncate">{t('search.product.appStoreWebPage')}</span>
      </a>
    </div>
  );
}
