import { ConfirmDialogHost } from './components/utils/components/confirmDialog';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
// First, so every colour the sheets below reach for is already defined.
import './theme/tokens.css';
import './css/style.css';
import './css/satoshi.css';
import 'jsvectormap/dist/jsvectormap.css';
import 'flatpickr/dist/flatpickr.min.css';
// After the stylesheets and before the app: the bundle reads localStorage for
// the language already chosen, so the first render is in the right one.
import './i18n';
// Adds "Why did this fail?" to every refusal toast; see src/lib/whyFailed.
import './lib/whyFailed/installRefusalToast';
import { Provider } from 'react-redux';
import store from './store';
import { ToastContainer } from 'react-toastify';
import { useIsDarkMode } from './theme/userTheme';

/**
 * ⚠️ A DEPLOY REMOVES LAST VERSION'S FILES (rsync --delete), and the screens
 * load on demand (App.tsx lazy). A page opened before a deploy then asks for a
 * screen file that is gone, and the screen never comes. Vite says so with
 * `vite:preloadError`: reload once, which fetches the new version. Once per
 * minute at most, so a file truly missing cannot reload the page forever.
 */
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('chunkReloadAt') || 0);
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem('chunkReloadAt', String(Date.now()));
  event.preventDefault();
  window.location.reload();
});


/**
 * The messages in the corner, in the mode the page is in.
 *
 * react-toastify picks its palette from `theme`, and it was never told -- so it
 * used its light one always, which style.css had painted dark. The class on
 * <html> is the app's own record of the mode, and it is watched rather than
 * read once: the switch in the header changes it mid-session.
 */
const Toasts = () => (
  <ToastContainer
    position="bottom-right"
    autoClose={1500}
    // Two at a time: a screen whose several loads each refuse used to stack a column of toasts.
    // The rest wait their turn.
    limit={2}
    hideProgressBar={false}
    newestOnTop={false}
    closeOnClick
    rtl={false}
    pauseOnFocusLoss
    draggable
    pauseOnHover
    theme={useIsDarkMode() ? 'dark' : 'light'}
    // Above SideDrawer (z-10000), which itself sits over the sidebar/top bar (9999).
    style={{ zIndex: 100000 }}
  />
);

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
 


    <Provider store={store}>
      <Toasts />

      <App />
      <ConfirmDialogHost />
    </Provider>

);
