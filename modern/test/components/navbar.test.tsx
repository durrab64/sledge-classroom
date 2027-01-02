import { describe, expect, it, vi } from 'vitest';
import { render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Navbar } from '@/components/layout/Navbar';

const here = path.dirname(fileURLToPath(import.meta.url));
const navbarCss = readFileSync(
  path.resolve(here, '../../src/styles/legacy-home-courses.css'),
  'utf8',
);

function maxWidthBlocks(css: string): { maxWidth: number; body: string }[] {
  const blocks: { maxWidth: number; body: string }[] = [];
  const open = /@media\s*\(max-width:\s*(\d+)px\)\s*\{/g;
  let match: RegExpExecArray | null;
  while ((match = open.exec(css)) !== null) {
    let depth = 1;
    let index = open.lastIndex;
    while (index < css.length && depth > 0) {
      if (css[index] === '{') depth += 1;
      else if (css[index] === '}') depth -= 1;
      index += 1;
    }
    blocks.push({
      maxWidth: Number(match[1]),
      body: css.slice(open.lastIndex, index - 1),
    });
  }
  return blocks;
}

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isOwner: false, signOut: vi.fn() }),
}));

vi.mock('@/features/global/GlobalExperienceContext', () => ({
  useGlobalExperience: () => ({
    settings: { mode: 'light' },
    toggleMode: vi.fn(),
  }),
}));

function renderNavbar(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Navbar />
    </MemoryRouter>,
  );
}

describe('Navbar Final Prep destination', () => {
  it('adds Final Prep to desktop and mobile navigation with the existing icon system', () => {
    const { container } = renderNavbar('/');
    const desktop = container.querySelector<HTMLElement>('#nav-links');
    const mobile = container.querySelector<HTMLElement>('#mobile-menu');
    expect(desktop).not.toBeNull();
    expect(mobile).not.toBeNull();
    if (!desktop || !mobile) return;

    const desktopLinks = within(desktop).getAllByRole('link');
    expect(desktopLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/courses',
      '/labs',
      '/calendar',
      '/final-prep',
    ]);

    const mobileLinks = within(mobile).getAllByRole('link');
    expect(mobileLinks.map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/courses',
      '/labs',
      '/calendar',
      '/final-prep',
    ]);

    const desktopFinal = within(desktop).getByRole('link', {
      name: 'Final Prep',
    });
    expect(desktopFinal).toHaveAttribute('href', '/final-prep');
    expect(desktopFinal).toHaveAttribute('data-page', 'final prep');
    expect(desktopFinal).toHaveClass('nav-link');
    expect(desktopFinal).not.toHaveClass('active');
    expect(desktopFinal.querySelector('i')).toHaveClass(
      'fas',
      'fa-clipboard-check',
    );

    const mobileFinal = within(mobile).getByRole('link', {
      name: 'Final Prep',
    });
    expect(mobileFinal).toHaveAttribute('href', '/final-prep');
    expect(mobileFinal).toHaveAttribute('data-page', 'final prep');
    expect(mobileFinal).toHaveClass('mobile-link');
    expect(mobileFinal.querySelector('i')).toHaveClass(
      'fas',
      'fa-clipboard-check',
    );

    // Existing destinations and icons remain untouched.
    expect(
      within(desktop).getByRole('link', { name: 'Courses' }).querySelector('i'),
    ).toHaveClass('fas', 'fa-book-open');
    expect(
      within(desktop).getByRole('link', { name: 'Labs' }).querySelector('i'),
    ).toHaveClass('fas', 'fa-flask');
    expect(
      within(desktop)
        .getByRole('link', { name: 'Calendar' })
        .querySelector('i'),
    ).toHaveClass('fas', 'fa-calendar-alt');
  });

  it('marks Final Prep active on both the landing and course dossier routes', () => {
    const landing = renderNavbar('/final-prep');
    const desktop = landing.container.querySelector<HTMLElement>('#nav-links');
    expect(desktop).not.toBeNull();
    if (desktop) {
      expect(
        within(desktop).getByRole('link', { name: 'Final Prep' }),
      ).toHaveClass('active');
      expect(
        within(desktop).getByRole('link', { name: 'Home' }),
      ).not.toHaveClass('active');
    }
    landing.unmount();

    const course = renderNavbar('/final-prep/os');
    const courseDesktop =
      course.container.querySelector<HTMLElement>('#nav-links');
    expect(courseDesktop).not.toBeNull();
    if (courseDesktop) {
      expect(
        within(courseDesktop).getByRole('link', { name: 'Final Prep' }),
      ).toHaveClass('active');
      expect(
        within(courseDesktop).getByRole('link', { name: 'Courses' }),
      ).not.toHaveClass('active');
    }
  });

  it('folds the five-link desktop nav into the mobile menu before its controls overflow', () => {
    // Five links (Final Prep included) need ~900px of inline min-content
    // width; the fold breakpoint must cover tablet widths up to that point.
    const fold = maxWidthBlocks(navbarCss).filter(
      (block) =>
        block.maxWidth >= 960 &&
        /\.nav-links\s*\{[^}]*display:\s*none/.test(block.body) &&
        /\.nav-actions\s*\{[^}]*margin-left:\s*auto/.test(block.body) &&
        /\.mobile-menu-btn\s*\{[^}]*display:\s*flex/.test(block.body),
    );
    expect(fold.length).toBeGreaterThan(0);
    // Desktop keeps all five destinations inline on wide viewports.
    expect(navbarCss).toMatch(/\.nav-links\s*\{[^}]*display:\s*flex/);
    expect(navbarCss).toMatch(/\.mobile-menu-btn\s*\{[^}]*display:\s*none/);
  });
});
