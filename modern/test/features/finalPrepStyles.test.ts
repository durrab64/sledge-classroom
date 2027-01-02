import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(
  path.resolve(here, '../../src/features/final-prep/final-prep.css'),
  'utf8',
);

describe('Final Prep stylesheet contract', () => {
  it('is scoped to the feature and ships no hardcoded palette', () => {
    expect(css).toContain('.page-final-prep {');
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(?:rgba?|hsla?|oklch|lab|lch)\(/);
    expect(css).not.toMatch(/data-zanpakuto/);
    expect(css).not.toMatch(/data-look/);
    expect(css).not.toMatch(/data-custom-accent/);
    expect(css).not.toMatch(/^\s*(:root|html\s*\{|body\b[^{]*\{)/m);
  });

  it('resolves every surface, text, accent and focus colour through semantic tokens', () => {
    const requiredTokens = [
      '--bg-primary',
      '--bg-secondary',
      '--bg-card',
      '--bg-card-hover',
      '--bg-hero',
      '--text-primary',
      '--text-secondary',
      '--text-tertiary',
      '--border-color',
      '--chrome-accent',
      '--hero-accent',
      '--hero-accent-strong',
      '--hero-glow-a',
      '--hero-glow-b',
      '--focus-ring',
      '--shadow-sm',
      '--shadow-md',
    ];
    for (const token of requiredTokens) {
      expect(css).toContain(`var(${token}`);
    }
  });

  it('declares explicit focus-visible and heading focus treatment', () => {
    expect(css).toMatch(/\.page-final-prep :is\(a, button\):focus-visible\s*\{[^}]*outline:\s*2px solid var\(--focus-ring/);
    expect(css).toMatch(/\.fp-course-card:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--focus-ring/);
    expect(css).toMatch(/\.fp-section-jump:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--focus-ring/);
    expect(css).toMatch(/\.fp-resource:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--focus-ring/);
    expect(css).toMatch(/\.fp-category-title:focus\s*\{[^}]*outline:\s*2px solid var\(--focus-ring/);
    expect(css).toMatch(/html\[data-theme\] \.page-final-prep \.fp-hero a:focus-visible/);
  });

  it('respects reduced motion, animation-off and forced-colors preferences', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*transition-duration:\s*0\.01ms !important/,
    );
    expect(css).toContain("html[data-animation='off'] .page-final-prep");
    expect(css).toContain('@media (forced-colors: active)');
    expect(css).not.toMatch(/animation:\s*[^;]*infinite/);
  });

  it('includes mobile-first responsive rules and usable touch targets', () => {
    expect(css).toContain('@media (max-width: 900px)');
    expect(css).toContain('@media (max-width: 640px)');
    expect(css).toContain('@media (max-width: 560px)');
    expect(css).toContain('@media (max-width: 390px)');
    expect(css).toMatch(/\.fp-section-nav\s*\{[^}]*grid-template-columns:\s*repeat\(5/);
    expect(css).toMatch(/@media \(max-width: 900px\)\s*\{[^}]*\.fp-section-nav\s*\{[^}]*repeat\(3/);
    expect(css).toMatch(/@media \(max-width: 560px\)\s*\{[^}]*\.fp-section-nav\s*\{[^}]*repeat\(2/);
    expect(css).toMatch(/\.fp-back\s*\{[^}]*min-height:\s*44px/);
    expect(css).toMatch(/\.fp-unknown-link\s*\{[^}]*min-height:\s*44px/);
    expect(css).toMatch(/\.fp-section-jump\s*\{[^}]*min-height:\s*66px/);
    expect(css).toMatch(/@media \(max-width: 640px\)\s*\{[\s\S]*\.fp-resource\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(css).toMatch(/@media \(max-width: 640px\)\s*\{[\s\S]*\.fp-resource-action\s*\{[^}]*flex:\s*1 0 100%/);
  });

  it('uses the editorial typography stack and restrained radii', () => {
    expect(css).toContain("'Bebas Neue'");
    expect(css).toContain("'JetBrains Mono'");
    expect(css).toContain("'Inter'");
    expect(css).toMatch(/\.fp-hero-title\s*\{[^}]*text-transform:\s*uppercase/);
    expect(css).toContain('--fp-radius: 4px;');
  });
});
