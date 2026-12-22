import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { FiGitBranch } from 'react-icons/fi';
import DropdownMessage from './DropdownMessage';
import DropdownNotification from './DropdownNotification';
import DropdownUser from './DropdownUser';
import LogoIcon from '../../images/logo/logo-icon.svg';
import GlobalSearch from './GlobalSearch';
import LanguageSwitcher from './LanguageSwitcher';
import useBranchCount from './useBranchCount';
import { Button } from '../../pages/UiElements/CustomButtons';
import { useVarIsDark } from '../../theme/design';

const Header = (props: {
  sidebarOpen: string | boolean | undefined;
  setSidebarOpen: (arg0: boolean) => void;
  showSidebarToggle?: boolean;
}) => {
  // The bar is navy in the new design and white in the classic one; what is
  // written on it follows the colour actually in force.
  const headerIsDark = useVarIsDark('--c-header');
  const { t } = useTranslation();
  const me = useSelector((state: any) => state.auth?.me);
  const branchCount = useBranchCount(Boolean(me?.branch));

  return (
    <header className="sticky top-0 z-999 flex w-full bg-[rgb(var(--c-header))] drop-shadow-1 dark:drop-shadow-none">
      <div className={`flex grow items-center justify-between gap-1 2xsm:gap-2 px-2 py-2 shadow-2 md:px-6 2xl:px-11 text-[rgb(var(--c-text))] ${headerIsDark ? 'dark-zone' : ''}`}>
        {/* shrink-0: squeezed, this group let the logo slide over the search
            box's magnifier on a tablet. The search box gives way instead. */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-4 lg:hidden">
          {/* <!-- Hamburger Toggle BTN --> */}
          {props.showSidebarToggle !== false ? (
            <Button
              aria-controls="sidebar"
              aria-label={t('shellUi.toggleMenu')}
              onClick={(e) => {
                e.stopPropagation();
                props.setSidebarOpen(!props.sidebarOpen);
              }}
              className="z-99999 block rounded-sm border border-[rgb(var(--c-border))] bg-[rgb(var(--c-surface))] p-1.5 shadow-sm lg:hidden"
            >
              <span className="relative block h-5.5 w-5.5 cursor-pointer">
                <span className="du-block absolute right-0 h-full w-full">
                  <span
                    className={`relative left-0 top-0 my-1 block h-0.5 w-0 rounded-sm bg-[rgb(var(--c-text))] delay-[0] duration-200 ease-in-out ${!props.sidebarOpen && 'w-full! delay-300'
                      }`}
                  ></span>
                  <span
                    className={`relative left-0 top-0 my-1 block h-0.5 w-0 rounded-sm bg-[rgb(var(--c-text))] delay-150 duration-200 ease-in-out ${!props.sidebarOpen && 'delay-400 w-full!'
                      }`}
                  ></span>
                  <span
                    className={`relative left-0 top-0 my-1 block h-0.5 w-0 rounded-sm bg-[rgb(var(--c-text))] delay-200 duration-200 ease-in-out ${!props.sidebarOpen && 'w-full! delay-500'
                      }`}
                  ></span>
                </span>
                <span className="absolute right-0 h-full w-full rotate-45">
                  <span
                    className={`absolute left-2.5 top-0 block h-full w-0.5 rounded-sm bg-[rgb(var(--c-text))] delay-300 duration-200 ease-in-out ${!props.sidebarOpen && 'h-0! delay-[0]!'
                      }`}
                  ></span>
                  <span
                    className={`delay-400 absolute left-0 top-2.5 block h-0.5 w-full rounded-sm bg-[rgb(var(--c-text))] duration-200 ease-in-out ${!props.sidebarOpen && 'h-0! delay-200!'
                      }`}
                  ></span>
                </span>
              </span>
            </Button>
          ) : null}
          {/* <!-- Hamburger Toggle BTN --> */}

          <Link className="block shrink-0 lg:hidden" to="/">
            <img src={LogoIcon} alt={t('shellUi.logo')} />
          </Link>
        </div>

        <GlobalSearch />

        {/* Wide gaps only from sm: on a phone they pushed the language switch
            into too little room and the search icon against the logo. */}
        <div className="flex items-center gap-3 sm:gap-7">
          {/* One branch: nothing to switch to, so no switch button. */}
          {me?.branch && (me.away_from || (branchCount ?? 0) > 1) && (
            <Link
              to="/switch-branch"
              title={me.branch}
              className={`hidden max-w-[14rem] items-center gap-1.5 rounded-full bg-black/5 px-3 py-1.5 text-sm font-semibold text-[rgb(var(--c-text))] ring-1 ring-inset transition hover:bg-black/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 sm:flex ${
                me.away_from ? 'ring-amber-400/70 dark:ring-amber-300/60' : 'ring-black/15 dark:ring-white/25'
              }`}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${me.away_from ? 'bg-amber-500 dark:bg-amber-300' : 'bg-emerald-500 dark:bg-emerald-400'}`}
              />
              <FiGitBranch className="h-4 w-4 shrink-0 opacity-80" />
              <span className="truncate">{me.branch}</span>
            </Link>
          )}
          <ul className="flex items-center gap-2 sm:gap-4">
            {/* <!-- Language (only when the company has turned its local language on) --> */}
            <li>
              <LanguageSwitcher />
            </li>

            {/* <!-- Notification Menu Area --> */}
            <DropdownNotification />
            {/* <!-- Notification Menu Area --> */}

            {/* <!-- Chat Notification Area --> */}
            <DropdownMessage />
            {/* <!-- Chat Notification Area --> */}
          </ul>

          {/* <!-- User Area --> */}
          <DropdownUser />
          {/* <!-- User Area --> */}
        </div>
      </div>
    </header>
  );
};

export default Header;
