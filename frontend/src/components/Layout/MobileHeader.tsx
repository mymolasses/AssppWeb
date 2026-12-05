import { useTranslation } from 'react-i18next';
import { MoonIcon, SunIcon, SystemIcon } from '../common/icons';
import { useSettingsStore } from '../../store/settings';

export default function MobileHeader() {
  const { t } = useTranslation();

  return (
    <>
      <header className="safe-top fixed left-0 right-0 top-0 z-40 w-full border-b border-black/[0.06] bg-white/80 backdrop-blur-xl backdrop-saturate-150 transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#1C1C1E]/80 md:hidden">
        <div className="grid h-14 grid-cols-[2.25rem_1fr_2.25rem] items-center gap-2 px-4">
          <img
            src="/icon-192x192.png"
            alt=""
            className="h-7 w-7 rounded-[8px] ring-1 ring-black/[0.08] dark:ring-white/10"
          />
          <h1 className="truncate text-center text-[17px] font-semibold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Asspp Web
          </h1>
          <ThemeToggle />
        </div>
      </header>
      <div className="md:hidden safe-top">
        <div className="h-14" />
      </div>
    </>
  );
}

function ThemeToggle() {
  const { theme, setTheme } = useSettingsStore();
  const { t } = useTranslation();

  const cycleTheme = () => {
    if (theme === 'system') setTheme('light');
    else if (theme === 'light') setTheme('dark');
    else setTheme('system');
  };

  return (
    <button
      type="button"
      onClick={cycleTheme}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.06] bg-[#F5F5F7] text-[#0071E3] transition-colors hover:bg-[#EBEBEF] dark:border-white/[0.08] dark:bg-[#2C2C2E] dark:text-[#2997FF] dark:hover:bg-[#3A3A3C]"
      title={t(`theme.${theme}`)}
    >
      {theme === 'light' && <SunIcon className="h-[18px] w-[18px]" />}
      {theme === 'dark' && <MoonIcon className="h-[18px] w-[18px]" />}
      {theme === 'system' && <SystemIcon className="h-[18px] w-[18px]" />}
    </button>
  );
}
