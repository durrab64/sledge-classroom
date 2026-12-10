import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { PwaInstallPrompt } from '@/pwa/PwaInstallPrompt';

function setUA(ua: string): void {
  Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
}

function setPlatform(platform: string): void {
  Object.defineProperty(navigator, 'platform', { value: platform, configurable: true });
}

function setMaxTouchPoints(value: number): void {
  Object.defineProperty(navigator, 'maxTouchPoints', { value, configurable: true });
}

function setNavigatorStandalone(value: boolean): void {
  Object.defineProperty(navigator, 'standalone', { value, configurable: true });
}

function mockMatchMedia(matches: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function createInstallEvent(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const prompt = vi.fn().mockResolvedValue(undefined);
  const userChoice = Promise.resolve({ outcome, platform: 'web' });
  const event = new Event('beforeinstallprompt', { cancelable: true });
  Object.assign(event, { platforms: ['web'], prompt, userChoice });
  return { event, prompt };
}

const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';
const IOS_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

describe('PwaInstallPrompt', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    localStorage.clear();
    window.location.hash = '';
    setUA(DESKTOP_UA);
    setPlatform('Win32');
    setMaxTouchPoints(0);
    setNavigatorStandalone(false);
    mockMatchMedia(false);
    document.querySelectorAll('.pwa-update').forEach((element) => element.remove());
  });

  afterEach(() => {
    vi.useRealTimers();
    window.location.hash = '';
  });

  it('shows the install prompt after a delay when beforeinstallprompt fires on Android', () => {
    setUA(ANDROID_UA);
    render(<PwaInstallPrompt />);

    const { event } = createInstallEvent();
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(8600);
    });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^install$/i })).toBeInTheDocument();
  });

  it('invokes the captured native prompt when Install is clicked', async () => {
    setUA(ANDROID_UA);
    render(<PwaInstallPrompt />);

    const { event, prompt } = createInstallEvent('accepted');
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(8600);
    });

    vi.useRealTimers();
    fireEvent.click(screen.getByRole('button', { name: /^install$/i }));
    await Promise.resolve();

    expect(prompt).toHaveBeenCalledTimes(1);
  });

  it('hides the prompt when the user accepts installation', async () => {
    setUA(ANDROID_UA);
    render(<PwaInstallPrompt />);

    const { event } = createInstallEvent('accepted');
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(8600);
    });

    vi.useRealTimers();
    fireEvent.click(screen.getByRole('button', { name: /^install$/i }));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem('sledge_pwa_installed')).toBe('1');
  });

  it('hides and persists dismissal when the user dismisses the native prompt', async () => {
    setUA(ANDROID_UA);
    render(<PwaInstallPrompt />);

    const { event } = createInstallEvent('dismissed');
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(8600);
    });

    vi.useRealTimers();
    fireEvent.click(screen.getByRole('button', { name: /^install$/i }));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem('sledge_pwa_install_dismissed_at')).not.toBeNull();
  });

  it('suppresses the prompt permanently after appinstalled', () => {
    setUA(ANDROID_UA);
    render(<PwaInstallPrompt />);

    const { event } = createInstallEvent();
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(8600);
    });

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem('sledge_pwa_installed')).toBe('1');
  });

  it('never shows the prompt when already installed in standalone mode', () => {
    setUA(ANDROID_UA);
    mockMatchMedia(true);
    render(<PwaInstallPrompt />);

    const { event } = createInstallEvent();
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(9000);
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows iOS installation instructions', () => {
    setUA(IOS_UA);
    render(<PwaInstallPrompt />);

    act(() => {
      vi.advanceTimersByTime(8600);
    });

    expect(screen.getByText(/On iPhone or iPad/i)).toBeInTheDocument();
    expect(screen.getByText(/Add to Home Screen/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^install$/i })).not.toBeInTheDocument();
  });

  it('detects iPadOS desktop-class devices', () => {
    setUA(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
    );
    setPlatform('MacIntel');
    setMaxTouchPoints(2);

    render(<PwaInstallPrompt />);

    act(() => {
      vi.advanceTimersByTime(8600);
    });

    expect(screen.getByText(/On iPhone or iPad/i)).toBeInTheDocument();
  });

  it('persists dismissal and suppresses the prompt for seven days', () => {
    setUA(ANDROID_UA);
    const { unmount } = render(<PwaInstallPrompt />);

    const { event } = createInstallEvent();
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(8600);
    });

    fireEvent.click(screen.getByRole('button', { name: /maybe later/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem('sledge_pwa_install_dismissed_at')).not.toBeNull();

    unmount();

    render(<PwaInstallPrompt />);
    const secondEvent = createInstallEvent().event;
    act(() => {
      window.dispatchEvent(secondEvent);
      vi.advanceTimersByTime(8600);
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the prompt again after the dismissal period expires', () => {
    const expiredTimestamp = Date.now() - 8 * 24 * 60 * 60 * 1000;
    localStorage.setItem('sledge_pwa_install_dismissed_at', String(expiredTimestamp));

    setUA(ANDROID_UA);
    render(<PwaInstallPrompt />);

    const { event } = createInstallEvent();
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(8600);
    });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('handles blocked storage without crashing', () => {
    setUA(ANDROID_UA);
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    render(<PwaInstallPrompt />);

    const { event } = createInstallEvent();
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(8600);
    });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(() => fireEvent.click(screen.getByRole('button', { name: /maybe later/i }))).not.toThrow();

    getItemSpy.mockRestore();
    setItemSpy.mockRestore();
  });

  it('does not show the prompt for desktop visitors without an install event', () => {
    setUA(DESKTOP_UA);
    render(<PwaInstallPrompt />);

    act(() => {
      vi.advanceTimersByTime(9000);
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not show the prompt on admin routes', () => {
    window.location.hash = '#/admin';
    setUA(ANDROID_UA);
    render(<PwaInstallPrompt />);

    const { event } = createInstallEvent();
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(9000);
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not show the prompt on login routes', () => {
    window.location.hash = '#/login';
    setUA(ANDROID_UA);
    render(<PwaInstallPrompt />);

    const { event } = createInstallEvent();
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(9000);
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('defers when an update notice is visible', () => {
    setUA(ANDROID_UA);
    const updateNotice = document.createElement('div');
    updateNotice.className = 'pwa-update';
    document.body.append(updateNotice);

    render(<PwaInstallPrompt />);

    const { event } = createInstallEvent();
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(9000);
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    updateNotice.remove();
  });

  it('supports Escape dismissal and exposes dialog semantics', () => {
    setUA(ANDROID_UA);
    render(<PwaInstallPrompt />);

    const { event } = createInstallEvent();
    act(() => {
      window.dispatchEvent(event);
      vi.advanceTimersByTime(8600);
    });

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'pwa-install-title');

    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows mobile fallback instructions when no native event is available', () => {
    setUA(ANDROID_UA);
    render(<PwaInstallPrompt />);

    act(() => {
      vi.advanceTimersByTime(8600);
    });

    expect(screen.getByText(/To install on this device/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^install$/i })).not.toBeInTheDocument();
  });
});
