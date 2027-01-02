import { describe, expect, it } from 'vitest';
import {
  RESOURCE_DESTINATION_OPTIONS,
  categoryIcon,
  categoryLabel,
  defaultCategoryForDestination,
  finalPrepCategoryOptions,
  isFinalPrepCategory,
} from '@/features/admin/adminDestinations';
import { FINAL_PREP_CATEGORIES } from '@/features/final-prep/finalPrepData';

describe('admin destination helpers', () => {
  it('offers exactly the two destinations in order', () => {
    expect(RESOURCE_DESTINATION_OPTIONS.map((o) => o.value)).toEqual([
      'regular',
      'final-prep',
    ]);
  });

  it('recognises the five Final Prep category ids and rejects legacy ones', () => {
    for (const category of FINAL_PREP_CATEGORIES) {
      expect(isFinalPrepCategory(category.id)).toBe(true);
    }
    expect(isFinalPrepCategory('lectures')).toBe(false);
    expect(isFinalPrepCategory('lab_tasks')).toBe(false);
    expect(isFinalPrepCategory('nope')).toBe(false);
  });

  it('labels and icons Final Prep categories from the canonical config', () => {
    expect(categoryLabel('important-questions')).toBe('Important Questions');
    expect(categoryLabel('pdf-materials')).toBe('PDF Materials');
    expect(categoryLabel('preparation-roadmap')).toBe('Preparation Roadmap');
    expect(categoryLabel('paper-scheme')).toBe('Paper Scheme');
    expect(categoryLabel('additional-resources')).toBe('Additional Resources');
    expect(categoryIcon('paper-scheme')).toBe('fas fa-file-signature');
  });

  it('falls back to legacy labels/icons for ordinary categories', () => {
    expect(categoryLabel('lectures')).toBe('Lecture Slides');
    expect(categoryLabel('lab_tasks')).toBe('Code & Lab Tasks');
    expect(categoryIcon('papers')).toBe('fas fa-scroll');
  });

  it('builds five select options with stable ids', () => {
    const options = finalPrepCategoryOptions();
    expect(options).toHaveLength(5);
    expect(options.map((o) => o.value)).toEqual(
      FINAL_PREP_CATEGORIES.map((c) => c.id),
    );
  });

  it('chooses the right default category when switching destination', () => {
    expect(defaultCategoryForDestination('final-prep', 'lectures')).toBe(
      'important-questions',
    );
    expect(defaultCategoryForDestination('regular', 'papers')).toBe('papers');
  });
});
