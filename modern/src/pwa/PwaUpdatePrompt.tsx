import { useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import './pwa.css';

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;
const FOCUS_CHECK_THROTTLE_MS = 5 * 60 * 1000;

/**
 * Registers the production service worker and shows a dismissible update
 * notice when a new deployment is waiting. The app never reloads on its own:
 * the user chooses when to activate the update.
 */
export function PwaUpdatePrompt() {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const lastCheckRef = useRef(0);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      registrationRef.current = registration ?? null;
      lastCheckRef.current = Date.now();
    },
    onRegisterError(error) {
      // Do not interrupt the app for a registration failure. The site remains
      // fully usable online and the browser will retry on a later visit.
      console.warn('Sledge Classroom service worker registration failed.', error);
    },
  });

  useEffect(() => {
    const checkForUpdate = () => {
      const registration = registrationRef.current;
      if (!registration || document.visibilityState !== 'visible') return;

      const now = Date.now();
      if (now - lastCheckRef.current < FOCUS_CHECK_THROTTLE_MS) return;
      lastCheckRef.current = now;
      registration.update().catch(() => {
        // Ignore transient update-check failures.
      });
    };

    // Check hourly while the app remains open. Background timers may be
    // throttled by the browser; the visibility/focus listener below catches up
    // when the user returns to the app. The interval is owned by this effect
    // so React StrictMode remounts and real unmounts clean it up correctly.
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      registrationRef.current?.update().catch(() => {
        // A failed check is not user-visible; the app still works online.
      });
    }, UPDATE_CHECK_INTERVAL_MS);

    document.addEventListener('visibilitychange', checkForUpdate);
    window.addEventListener('focus', checkForUpdate);

    return () => {
      document.removeEventListener('visibilitychange', checkForUpdate);
      window.removeEventListener('focus', checkForUpdate);
      window.clearInterval(interval);
    };
  }, []);

  if (!needRefresh) return null;

  return (
    <div
      className="pwa-update"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="pwa-update-icon" aria-hidden="true">
        <i className="fas fa-arrows-rotate" />
      </span>
      <span className="pwa-update-copy">
        <strong>Update available</strong>
        <span>A new version of Sledge Classroom is ready.</span>
      </span>
      <span className="pwa-update-actions">
        <button
          type="button"
          className="pwa-update-refresh"
          onClick={() => {
            void updateServiceWorker(true);
          }}
        >
          Refresh
        </button>
        <button
          type="button"
          className="pwa-update-dismiss"
          aria-label="Dismiss update notification"
          onClick={() => setNeedRefresh(false)}
        >
          <i className="fas fa-times" aria-hidden="true" />
        </button>
      </span>
    </div>
  );
}
