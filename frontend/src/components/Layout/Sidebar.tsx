import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import {
  AccountsIcon,
  DownloadsIcon,
  HomeIcon,
  MoonIcon,
  SearchIcon,
  SettingsIcon,
  SunIcon,
  SystemIcon,
} from '../common/icons';
import { useSettingsStore } from '../../store/settings';

const navItems = [
  { to: '/', label: 'home', icon: HomeIcon },
  { to: '/accounts', label: 'accounts', icon: AccountsIcon },
  { to: '/search', label: 'search', icon: SearchIcon },
  { to: '/downloads', label: 'downloads', icon: DownloadsIcon },
  { to: '/settings', label: 'settings', icon: SettingsIcon },
];

export default function Sidebar() {
  const { t } = useTranslation();

  return (
    <aside className="sticky top-0 z-30 hidden h-screen h-[100dvh] w-60 flex-col border-r border-black/[0.06] bg-white/80 backdrop-blur-xl transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#1C1C1E]/80 md:flex">
      <div className="px-5 pb-4 pt-6">
        <div className="flex items-center gap-3">
          <img
            src="/icon-192x192.png"
            alt=""
            className="h-9 w-9 rounded-[11px] ring-1 ring-black/[0.08] dark:ring-white/10"
          />
          <h1 className="text-[16px] font-semibold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Asspp Web
          </h1>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex min-h-11 items-center gap-3 rounded-2xl px-3.5 py-2 text-[14px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#0071E3]/[0.1] text-[#0062C7] dark:bg-[#2997FF]/[0.16] dark:text-[#2997FF]'
                  : 'text-[#515154] hover:bg-black/[0.04] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7]'
              }`
            }
          >
            <item.icon className="h-5 w-5 shrink-0" />
            {t(`nav.${item.label}`)}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-black/[0.06] p-3.5 dark:border-white/[0.08]">
        <ThemeToggle />
      </div>
    </aside>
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
      className="flex min-h-11 w-full items-center gap-3 rounded-2xl border border-black/[0.06] bg-[#F5F5F7]/90 px-3.5 py-2.5 text-[14px] font-medium text-[#515154] transition-colors hover:bg-[#EBEBEF] hover:text-[#1D1D1F] dark:border-white/[0.08] dark:bg-[#2C2C2E]/80 dark:text-[#D1D1D6] dark:hover:bg-[#3A3A3C] dark:hover:text-[#F5F5F7]"
      title={t(`theme.${theme}`)}
    >
      {theme === 'light' && <SunIcon className="h-5 w-5" />}
      {theme === 'dark' && <MoonIcon className="h-5 w-5" />}
      {theme === 'system' && <SystemIcon className="h-5 w-5" />}
      <span>{t(`theme.${theme}`)}</span>
    </button>
  );
}
