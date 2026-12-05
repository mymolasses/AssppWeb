import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import { AccountsIcon, DownloadsIcon, HomeIcon, SearchIcon, SettingsIcon } from '../common/icons';

const navItems = [
  { to: '/', label: 'home', icon: HomeIcon },
  { to: '/accounts', label: 'accounts', icon: AccountsIcon },
  { to: '/search', label: 'search', icon: SearchIcon },
  { to: '/downloads', label: 'downloads', icon: DownloadsIcon },
  { to: '/settings', label: 'settings', icon: SettingsIcon },
];

export default function MobileNav() {
  const { t } = useTranslation();

  return (
    <nav className="safe-bottom fixed bottom-3 left-3 right-3 z-50 rounded-[28px] bg-white/88 shadow-[0_12px_36px_-8px_rgb(0_0_0_/_0.16)] ring-1 ring-black/[0.08] backdrop-blur-2xl backdrop-saturate-150 transition-colors duration-200 dark:bg-[#18181B]/90 dark:ring-white/[0.1] md:hidden">
      <div className="flex h-[3.75rem] items-stretch justify-around px-1.5">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1 text-[10px] font-medium leading-none transition-colors ${
                isActive
                  ? 'text-[#1D1D1F] dark:text-white'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-[#F5F5F7]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full ${
                    isActive
                      ? 'bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F]'
                      : ''
                  }`}
                >
                  <item.icon className="h-[19px] w-[19px] shrink-0" />
                </span>
                <span className="max-w-full truncate px-1">{t(`nav.${item.label}`)}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
