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
    <nav className="safe-bottom fixed bottom-0 left-0 right-0 z-50 border-t border-black/[0.06] bg-white/80 backdrop-blur-xl backdrop-saturate-150 transition-colors duration-200 dark:border-white/[0.08] dark:bg-[#1C1C1E]/80 md:hidden">
      <div className="flex h-[3.75rem] items-stretch justify-around px-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1 text-[10px] font-medium leading-none transition-colors ${
                isActive
                  ? 'text-[#0062C7] dark:text-[#2997FF]'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:text-[#F5F5F7]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full ${
                    isActive
                      ? 'bg-[#0071E3]/[0.1] dark:bg-[#2997FF]/[0.16]'
                      : ''
                  }`}
                >
                  <item.icon className="h-[20px] w-[20px] shrink-0" />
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
