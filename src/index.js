import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import { IN_OLD_APP } from './utils/appMode';
import AppErrorBoundary from './components/AppErrorBoundary';

const startupUrl = new URL(window.location.href);
if (startupUrl.searchParams.has('_ugcad_reload')) {
  startupUrl.searchParams.delete('_ugcad_reload');
  window.history.replaceState(window.history.state, '', startupUrl.toString());
}

// Inside the UGCad Android/iOS app the native shell already pads for the status and
// navigation bars, yet the WebView still reports them as safe-area insets. Flag it so
// the admin CSS applies each inset exactly once (see --safe-* in admin-mobile.css).
if (IN_OLD_APP) document.documentElement.classList.add('in-native-app');

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </React.StrictMode>,
);

// ── PWA: service worker (public/sw.js) ───────────────────────────────────────
// Production only (a dev worker would cache stale hot-reload bundles) and never inside the
// native app's WebView, which has its own shell. The worker serves /offline.html when a page
// load fails and never caches API/auth responses (see the header comment in sw.js).
// Updates use the normal worker lifecycle, without a banner or a forced page reload.

function registerServiceWorker() {
  if (process.env.NODE_ENV !== 'production') return;
  if (!('serviceWorker' in navigator) || window.ReactNativeWebView) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        // Check for releases quietly; waiting workers activate after existing tabs close.
        window.setInterval(() => reg.update().catch(() => {}), 60000);
        // An installed app can stay open for days: look for a new version whenever it returns to the foreground.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      })
      .catch(() => { /* no SW (private mode, blocked): the site still works online */ });
  });
}

registerServiceWorker();
