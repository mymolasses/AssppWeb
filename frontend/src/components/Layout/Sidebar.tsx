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
    <header className="sticky top-0 z-40 hidden w-full px-6 pt-4 pb-2 transition-colors duration-200 md:block">
      <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4">
        <NavLink
          to="/"
          className="flex items-center gap-2.5 rounded-full bg-white/80 py-1.5 pl-2 pr-4 shadow-[0_2px_12px_-4px_rgb(0_0_0_/_0.08)] ring-1 ring-black/[0.06] backdrop-blur-xl transition-colors hover:bg-white dark:bg-[#18181B]/80 dark:ring-white/[0.08] dark:hover:bg-[#18181B]"
        >
          <img
            src="/icon-192x192.png"
            alt=""
            className="h-8 w-8 rounded-full ring-1 ring-black/[0.08] dark:ring-white/10"
          />
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Asspp Web
          </span>
        </NavLink>

        <nav
          aria-label="Primary"
          className="flex items-center gap-1 rounded-full bg-white/85 p-1.5 shadow-[0_8px_30px_-10px_rgb(0_0_0_/_0.1)] ring-1 ring-black/[0.06] backdrop-blur-2xl dark:bg-[#18181B]/85 dark:ring-white/[0.08]"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex min-h-9 items-center gap-2 rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-[#1D1D1F] text-white shadow-xs dark:bg-[#F5F5F7] dark:text-[#1D1D1F]'
                    : 'text-[#515154] hover:bg-black/[0.045] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.07] dark:hover:text-[#F5F5F7]'
                }`
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span>{t(`nav.${item.label}`)}</span>
            </NavLink>
          ))}
        </nav>

        <ThemeToggle />
      </div>
    </header>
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
      className="flex h-11 items-center gap-2 rounded-full bg-white/80 px-4 text-[13px] font-medium text-[#515154] shadow-[0_2px_12px_-4px_rgb(0_0_0_/_0.08)] ring-1 ring-black/[0.06] backdrop-blur-xl transition-colors hover:bg-white hover:text-[#1D1D1F] dark:bg-[#18181B]/80 dark:text-[#D1D1D6] dark:ring-white/[0.08] dark:hover:bg-[#18181B] dark:hover:text-white"
      title={t(`theme.${theme}`)}
    >
      {theme === 'light' && <SunIcon className="h-4 w-4" />}
      {theme === 'dark' && <MoonIcon className="h-4 w-4" />}
      {theme === 'system' && <SystemIcon className="h-4 w-4" />}
      <span className="hidden lg:inline">{t(`theme.${theme}`)}</span>
    </button>
  );
}
