import React, { Suspense, useEffect, useState } from 'react';
import Header from '../components/Header/index';
import Sidebar from '../components/Sidebar/index';
import TopbarMenu from '../components/TopbarMenu';
import { useDispatch, useSelector } from 'react-redux';
import { Outlet, useLocation, Navigate } from 'react-router-dom';
import ROUTES from '../components/services/appRoutes';
import { needsBusiness } from '../features/authReducer';
import { fetchCurrentSubscription } from '../components/modules/subscription/subscriptionSlice';
import SubscriptionStatusBanner from '../components/modules/subscription/SubscriptionStatusBanner';
import DayCloseReminder from '../components/modules/dayclose/DayCloseReminder';
import InAppMessageHost from '../components/modules/in-app-messages/InAppMessageHost';
import { isUserFeatureEnabled } from '../components/utils/userFeatureSettings';
import useCtrlUUpdate from '../components/utils/hooks/useCtrlUUpdate';
import { useTrxDateSync } from '../components/utils/hooks/useTrxDateSync';
import WhyFailedDialog from '../components/modules/support/WhyFailedDialog';
import HelpProvider from '../components/help/HelpProvider';
import UiTranslator from '../i18n/UiTranslator';
import { moduleOffFor } from '../components/modules/branch/branchModules';
import ModuleOffPanel from '../components/modules/branch/ModuleOffPanel';
import Loader from '../common/Loader';
import ErrorBoundary from '../components/utils/components/ErrorBoundary';
import * as TAB_GROUPS from '../components/services/tabGroups';

/**
 * The screen's identity for remounting: its path, except that every tab of one
 * tab bar (services/tabGroups) shares the bar's -- moving between tabs must not
 * rebuild the bar, or each change blanks the page before the next tab shows.
 */
const screenKey = (path: string) => {
  for (const group of Object.values(TAB_GROUPS)) {
    if (Array.isArray(group) && group.some((tab: any) => tab?.path === path || tab?.also?.includes(path))) {
      return `tabs:${group[0].path}`;
    }
  }
  return path;
};
import { useTranslation } from 'react-i18next';
import { useLocalDigits } from '../i18n/useLocalDigits';

interface DefaultLayoutProps {
  isLoggedIn: boolean;
  isLoading: boolean;
  user: any;
}

const DefaultLayout: React.FC<DefaultLayoutProps> = ({ isLoggedIn, isLoading, user }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Every routed screen shows Bangla digits while a local language is on.
  // ponytail: modals portalled to document.body are outside this box.
  const { i18n } = useTranslation();
  const digitsRef = React.useRef<HTMLDivElement>(null);
  // isLoggedIn in the switch: the box below only mounts once signed in, and the
  // hook must re-run then to find it.
  useLocalDigits(digitsRef, Boolean(isLoggedIn) && (i18n.language || 'en') !== 'en');
  const location = useLocation();
  const dispatch = useDispatch<any>();
  const subscription = useSelector((state: any) => state.subscription);
  const settings = useSelector((state: any) => state.settings);
  // A lapsed company sees no menu at all -- only the renew pages and the
  // header (for logging out). User 1, the owner, is never locked.
  const cur = subscription.current;
  const blocked =
    Number(user?.id) !== 1 &&
    (cur?.access_state ?? (cur?.access_status === 'blocked' ? 'blocked' : 'full')) === 'blocked';
  const useSidebarMenu = !blocked && isUserFeatureEnabled(settings, 'sidebar_menu');
  // A screen of a module this branch has switched off (Branch Settings ->
  // Modules) -- reached by a typed or bookmarked address, since the menu hides it.
  const moduleOff = settings?.data ? moduleOffFor(settings.data.branch, location.pathname) : undefined;

  // Ctrl+U presses the screen's own Update button -- every screen that has one.
  useCtrlUUpdate();

  // Day Close / Jump Date in another tab or on another PC reaches this tab too.
  useTrxDateSync();

  useEffect(() => {
    if (!isLoggedIn || isLoading || !user) return;
    if (subscription.initialized) return;
    if (subscription.loadingCurrent) return;
    dispatch(fetchCurrentSubscription());
  }, [dispatch, isLoading, isLoggedIn, subscription.initialized, subscription.loadingCurrent, user]);

  // An account with no company yet opens nothing but the onboarding form. The
  // API refuses everything else for it (409 / 10040), so drawing the layout
  // would only be a screen full of failed requests.
  // The stored session is still being checked: wait for it here. Sending the
  // user to /login meanwhile mounted the sign-in screen (and its Google
  // button, whose config endpoint is throttled) on every page load.
  if (!isLoggedIn && isLoading) return <Loader />;

  if (isLoggedIn && needsBusiness(user)) {
    return <Navigate to={ROUTES.onboarding_business} replace />;
  }

  return isLoggedIn ? (
    <div className="bg-[rgb(var(--c-page))] dark:text-[rgb(var(--c-text-muted))]">
      {/* Fixed form words (labels, placeholders, options) follow the language. */}
      <UiTranslator />
      {/* <!-- ===== Page Wrapper Start ===== --> */}
      {/* h-dvh, not h-screen: on a phone the browser's own bars make 100vh
          taller than the visible screen, so the bottom of the page (and the
          Save beside it) sat below the one scroller the shell has. */}
      <div className="flex h-dvh overflow-hidden">
        {/* <!-- ===== Sidebar Start ===== --> */}
        {useSidebarMenu ? (
          <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
        ) : null}
        {/* <!-- ===== Sidebar End ===== --> */}

        {/* <!-- ===== Content Area Start ===== --> */}
        <div className="relative flex flex-1 flex-col overflow-y-auto overflow-x-hidden">
          {/* <!-- ===== Header Start ===== --> */}
          {useSidebarMenu || blocked ? (
            <Header
              sidebarOpen={sidebarOpen}
              setSidebarOpen={setSidebarOpen}
              showSidebarToggle={useSidebarMenu}
            />
          ) : null}
          {/* <!-- ===== Header End ===== --> */}

          {!useSidebarMenu && !blocked ? <TopbarMenu /> : null}

          {/* <!-- ===== Main Content Start ===== --> */}
          <main>
            {/* <div className="mx-auto max-w-(--breakpoint-2xl) p-4 2xl:p-6">  */}
            <div ref={digitsRef} className="mx-auto p-4 2xl:p-6">
              {/* One help dialog for the whole project: screens only ask it to
                  open their topic, and it sits above the routed screen so a
                  half-typed form is never unmounted. */}
              <HelpProvider>
                {/* One "Why did this fail?" dialog; refusal toasts open it. */}
                <WhyFailedDialog />
                <SubscriptionStatusBanner subscription={subscription.current} />
                <DayCloseReminder />
                {user?.away_from && location.pathname.startsWith('/accounts') && (
                  <div role="alert" className="mb-3 rounded border border-warning/40 bg-warning/10 px-4 py-2 text-sm font-medium text-warning">
                    You are working in {user.branch}, not your usual branch ({user.away_from}). Vouchers saved here belong to {user.branch}.
                  </div>
                )}
                {moduleOff ? (
                  <ModuleOffPanel title={moduleOff.title} />
                ) : (
                  // ⚠️ KEYED BY SCREEN, NOT PATH, AND SUSPENSE OUTSIDE IT. A path
                  // key rebuilt the tab bar on every tab change (blank, then the
                  // loader); screenKey keeps one tab bar's screens together,
                  // and resetKey still clears a crash on any move. Elsewhere a
                  // new path is a fresh screen, as before.
                  <Suspense fallback={<Loader />}>
                    <ErrorBoundary key={screenKey(location.pathname)} resetKey={location.pathname}>
                      <Outlet />
                    </ErrorBoundary>
                  </Suspense>
                )}
              </HelpProvider>
            </div>
          </main>
          {/* <!-- ===== Main Content End ===== --> */}
        </div>
        {/* <!-- ===== Content Area End ===== --> */}
      </div>
      {/* <!-- ===== Page Wrapper End ===== --> */}

      {/* Admin-authored pop-up campaigns, above every screen. */}
      <ErrorBoundary quiet>
        <InAppMessageHost />
      </ErrorBoundary>
    </div>
  ) : (
    <Navigate to={ROUTES.login} replace state={{ from: location }} />
  );
};

export default DefaultLayout;
