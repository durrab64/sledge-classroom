import { useEffect, useRef, useState } from 'react';
import './PwaInstallPrompt.css';

const DISMISS_KEY = 'sledge_pwa_install_dismissed_at';
const INSTALLED_KEY = 'sledge_pwa_installed';
const DISMISS_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const SHOW_DELAY_MS = 8000;
const POST_READY_DELAY_MS = 250;
const POST_EVENT_DELAY_MS = 500;

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

function isIOSDevice(): boolean {
  const ua = navigator.userAgent || '';
  const iOS = /iPad|iPhone|iPod/.test(ua);
  const iPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return iOS || iPadOS;
}

function isStandaloneMode(): boolean {
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
  } catch {
    // Ignore unsupported media query implementations.
  }
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isMobileDevice(): boolean {
  const ua = navigator.userAgent || '';
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || navigator.maxTouchPoints > 1;
}

function readInstalledFlag(): boolean {
  try {
    return localStorage.getItem(INSTALLED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeInstalledFlag(): void {
  try {
    localStorage.setItem(INSTALLED_KEY, '1');
  } catch {
    // Storage may be unavailable or blocked; installation state still works in memory.
  }
}

function readDismissed(dismissedUntilRef: { current: number }): boolean {
  if (dismissedUntilRef.current > Date.now()) return true;
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < DISMISS_DURATION_MS;
  } catch {
    return false;
  }
}

function writeDismissed(dismissedUntilRef: { current: number }): void {
  dismissedUntilRef.current = Date.now() + DISMISS_DURATION_MS;
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // Storage may be unavailable or blocked; an in-memory expiry still applies.
  }
}

function isBlockedRoute(): boolean {
  const hash = (window.location.hash || '').replace(/^#/, '');
  const path = hash.split('?')[0].toLowerCase();
  return (
    path === '/admin' ||
    path.startsWith('/admin/') ||
    path === '/login' ||
    path.startsWith('/login/')
  );
}

function hasBlockingOverlay(installDialog: HTMLElement | null): boolean {
  try {
    if (document.querySelector('.pwa-update')) return true;
    const dialogs = Array.from(
      document.querySelectorAll('[role="dialog"], [aria-modal="true"]'),
    );
    return dialogs.some(
      (element) =>
        element !== installDialog && element.getAttribute('aria-hidden') !== 'true',
    );
  } catch {
    return false;
  }
}

export function PwaInstallPrompt() {
  const [show, setShow] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [canInstallNative, setCanInstallNative] = useState(false);
  const [showIOSInstructions, setShowIOSInstructions] = useState(false);
  const [showFallbackInstructions, setShowFallbackInstructions] = useState(false);

  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const installedRef = useRef(false);
  const dismissedUntilRef = useRef(0);
  const readyRef = useRef(false);
  const isIOSRef = useRef(false);
  const showTimerRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const mobileRef = useRef(false);

  const handleDismiss = () => {
    writeDismissed(dismissedUntilRef);
    setShow(false);
  };

  const handleInstall = async () => {
    const deferred = deferredPromptRef.current;
    if (!deferred) return;
    deferredPromptRef.current = null;
    setCanInstallNative(false);

    try {
      await deferred.prompt();
    } catch {
      // Native prompt failures should not break the app.
    }

    try {
      const choice = await deferred.userChoice;
      if (choice.outcome === 'accepted') {
        installedRef.current = true;
        setIsInstalled(true);
        setShow(false);
        writeInstalledFlag();
        try {
          localStorage.removeItem(DISMISS_KEY);
        } catch {
          // Ignore storage cleanup failures.
        }
      } else {
        handleDismiss();
      }
    } catch {
      handleDismiss();
    }
  };

  const tryShow = () => {
    if (installedRef.current) return;
    if (readDismissed(dismissedUntilRef)) return;
    if (isBlockedRoute()) return;
    if (hasBlockingOverlay(dialogRef.current)) return;

    const deferred = deferredPromptRef.current;
    if (deferred) {
      setCanInstallNative(true);
      setShowIOSInstructions(false);
      setShowFallbackInstructions(false);
      setShow(true);
      return;
    }

    if (isIOSRef.current && mobileRef.current) {
      setShowIOSInstructions(true);
      setCanInstallNative(false);
      setShowFallbackInstructions(false);
      setShow(true);
      return;
    }

    if (mobileRef.current && !isIOSRef.current) {
      setShowFallbackInstructions(true);
      setCanInstallNative(false);
      setShowIOSInstructions(false);
      setShow(true);
    }
  };

  useEffect(() => {
    mobileRef.current = isMobileDevice();
    const ios = isIOSDevice();
    isIOSRef.current = ios;

    if (isStandaloneMode() || readInstalledFlag()) {
      installedRef.current = true;
      setIsInstalled(true);
      return;
    }

    const scheduleReady = () => {
      readyRef.current = true;
      window.setTimeout(() => tryShow(), POST_READY_DELAY_MS);
    };

    showTimerRef.current = window.setTimeout(scheduleReady, SHOW_DELAY_MS);

    const onBeforeInstallPrompt = (event: Event) => {
      const promptEvent = event as BeforeInstallPromptEvent;
      try {
        promptEvent.preventDefault();
      } catch {
        // Some browsers may not allow preventing the default mini-infobar.
      }
      deferredPromptRef.current = promptEvent;
      if (readyRef.current) {
        window.setTimeout(() => tryShow(), POST_EVENT_DELAY_MS);
      }
    };

    const onAppInstalled = () => {
      deferredPromptRef.current = null;
      installedRef.current = true;
      setIsInstalled(true);
      setShow(false);
      writeInstalledFlag();
      try {
        localStorage.removeItem(DISMISS_KEY);
      } catch {
        // Ignore storage cleanup failures.
      }
    };

    const onHashChange = () => {
      if (isBlockedRoute()) {
        setShow(false);
      } else if (readyRef.current) {
        tryShow();
      }
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('hashchange', onHashChange);

    return () => {
      if (showTimerRef.current !== null) {
        window.clearTimeout(showTimerRef.current);
        showTimerRef.current = null;
      }
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  useEffect(() => {
    if (!show) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;

    const focusFirst = () => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = dialog.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable.length > 0 ? focusable[0] : dialog;
      first.focus();
    };

    const frame = window.requestAnimationFrame(() => {
      window.setTimeout(focusFirst, 0);
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleDismiss();
        return;
      }
      if (event.key !== 'Tab') return;

      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute('disabled'));

      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocusedRef.current?.focus?.();
    };
  }, [show]);

  if (isInstalled || !show) return null;

  const titleId = 'pwa-install-title';
  const descriptionId = 'pwa-install-description';

  return (
    <div className="pwa-install-backdrop" onClick={handleDismiss} role="presentation">
      <div
        className="pwa-install-sheet"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        data-pwa-install-dialog="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="pwa-install-header">
          <img
            className="pwa-install-icon"
            src="/pwa-192x192.png"
            alt="Sledge Classroom app icon"
            width="56"
            height="56"
          />
          <div className="pwa-install-heading">
            <h2 id={titleId}>Install Sledge Classroom</h2>
            <p id={descriptionId}>
              Add the app to your home screen for faster access, a cleaner full-screen experience, and quick
              return to your notes, labs, and past papers.
            </p>
          </div>
          <button
            type="button"
            className="pwa-install-close"
            aria-label="Dismiss installation prompt"
            onClick={handleDismiss}
          >
            <i className="fas fa-times" aria-hidden="true" />
          </button>
        </div>

        {showIOSInstructions ? (
          <div className="pwa-install-instructions">
            <p className="pwa-install-steps-title">On iPhone or iPad:</p>
            <ol className="pwa-install-steps">
              <li>
                <i className="fas fa-arrow-up-from-bracket" aria-hidden="true" /> Tap the Share button.
              </li>
              <li>
                <i className="fas fa-plus-square" aria-hidden="true" /> Choose “Add to Home Screen.”
              </li>
              <li>
                <i className="fas fa-check" aria-hidden="true" /> Tap Add to confirm.
              </li>
            </ol>
            <p className="pwa-install-note">
              iOS browsers use the Share menu for installation. If you do not see the option, use Safari or
              update iOS.
            </p>
          </div>
        ) : null}

        {showFallbackInstructions ? (
          <div className="pwa-install-instructions">
            <p className="pwa-install-steps-title">To install on this device:</p>
            <ol className="pwa-install-steps">
              <li>Open your browser menu.</li>
              <li>Select “Install app” or “Add to Home Screen.”</li>
              <li>Confirm the installation.</li>
            </ol>
          </div>
        ) : null}

        <div className="pwa-install-actions">
          {canInstallNative ? (
            <button type="button" className="pwa-install-primary" onClick={() => void handleInstall()}>
              Install
            </button>
          ) : null}
          <button type="button" className="pwa-install-secondary" onClick={handleDismiss}>
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
