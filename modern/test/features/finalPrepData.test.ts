import { describe, expect, it } from 'vitest';
import {
  COURSES,
  LAB_COURSES,
} from '@/features/courses/courseData';
import type { CourseId, ResourceType } from '@/types';
import {
  FINAL_PREP_CATEGORIES,
  FINAL_PREP_EMPTY_COURSE_MESSAGE,
  FINAL_PREP_EMPTY_SECTION_MESSAGE,
  FINAL_PREP_RESOURCES,
  buildFinalPrepDossiers,
  getFinalPrepCategory,
  getFinalPrepCourses,
  getFinalPrepDossier,
  getFinalPrepResourceLink,
  type FinalPrepCategoryId,
  type FinalPrepResource,
} from '@/features/final-prep/finalPrepData';

const DRIVE_A = 'https://drive.google.com/file/d/fp-file-a/view';
const DRIVE_B = 'https://drive.google.com/file/d/fp-file-b/view';
const DRIVE_C = 'https://drive.google.com/file/d/fp-file-c/view';
const DRIVE_D = 'https://drive.google.com/file/d/fp-file-d/view';
const DRIVE_E = 'https://drive.google.com/file/d/fp-file-e/view';

function resource(
  overrides: Partial<FinalPrepResource> &
    Pick<FinalPrepResource, 'id' | 'courseId' | 'category' | 'title' | 'url'>,
): FinalPrepResource {
  return overrides;
}

describe('Final Prep categories and canonical course catalogue', () => {
  it('defines the five required categories in order', () => {
    expect(FINAL_PREP_CATEGORIES.map((category) => category.id)).toEqual([
      'important-questions',
      'pdf-materials',
      'preparation-roadmap',
      'paper-scheme',
      'additional-resources',
    ]);
    expect(FINAL_PREP_CATEGORIES.map((category) => category.title)).toEqual([
      'Important Questions',
      'PDF Materials',
      'Preparation Roadmap',
      'Paper Scheme',
      'Additional Resources',
    ]);
    expect(FINAL_PREP_CATEGORIES.map((category) => category.index)).toEqual([
      '01',
      '02',
      '03',
      '04',
      '05',
    ]);
    expect(new Set(FINAL_PREP_CATEGORIES.map((c) => c.id)).size).toBe(5);
    expect(getFinalPrepCategory('paper-scheme')?.title).toBe('Paper Scheme');
    expect(getFinalPrepCategory('lectures')).toBeNull();
  });

  it('reads every academic course from the canonical COURSES registry', () => {
    const courses = getFinalPrepCourses();
    expect(courses).toBe(COURSES);
    expect(courses.map((course) => course.id)).toEqual(
      COURSES.map((course) => course.id),
    );
    expect(courses.map((course) => course.code)).toEqual([
      'STAT 301',
      'CS 311',
      'MATH 201',
      'CS 321',
      'CS 341',
      'CS 331',
    ]);
    expect(courses).toHaveLength(COURSES.length);
    // Courses that also run a lab remain one academic course, not two rows.
    expect(LAB_COURSES.map((course) => course.id)).toEqual([
      'os',
      'web',
      'arch',
    ]);
    expect(
      new Set(courses.map((course) => course.id)).size,
    ).toBe(courses.length);
    expect(courses.length).toBeGreaterThanOrEqual(LAB_COURSES.length);
  });

  it('ships an empty owner-maintained resource configuration', () => {
    expect(FINAL_PREP_RESOURCES).toEqual([]);
    expect(FINAL_PREP_EMPTY_COURSE_MESSAGE).toBe(
      'Preparation materials are being organized.',
    );
    expect(FINAL_PREP_EMPTY_SECTION_MESSAGE).toBe(
      'No resources have been added to this section yet.',
    );
  });
});

describe('buildFinalPrepDossiers', () => {
  it('builds one empty five-section dossier per canonical course by default', () => {
    const dossiers = buildFinalPrepDossiers();
    expect(dossiers).toHaveLength(COURSES.length);
    expect(dossiers.map((dossier) => dossier.course.id)).toEqual(
      COURSES.map((course) => course.id),
    );

    for (const dossier of dossiers) {
      expect(dossier.resourceCount).toBe(0);
      expect(dossier.sections).toHaveLength(5);
      expect(dossier.sections.map((section) => section.category.id)).toEqual(
        FINAL_PREP_CATEGORIES.map((category) => category.id),
      );
      for (const section of dossier.sections) {
        expect(section.resources).toEqual([]);
      }
    }
  });

  it('associates explicit resources with the right course and category', () => {
    const resources: FinalPrepResource[] = [
      resource({
        id: 'cal-q',
        courseId: 'calculus',
        category: 'important-questions',
        title: 'Calculus Important Questions',
        url: 'https://example.edu/calculus/questions.pdf',
        fileType: 'pdf',
      }),
      resource({
        id: 'cal-pdf',
        courseId: 'calculus',
        category: 'pdf-materials',
        title: 'Calculus Formula Sheets',
        url: 'https://example.edu/calculus/formulas.pdf',
      }),
      resource({
        id: 'cal-roadmap',
        courseId: 'calculus',
        category: 'preparation-roadmap',
        title: 'Calculus Revision Roadmap',
        url: 'https://example.edu/calculus/roadmap',
      }),
      resource({
        id: 'cal-scheme',
        courseId: 'calculus',
        category: 'paper-scheme',
        title: 'Calculus Paper Scheme',
        url: 'https://example.edu/calculus/scheme.pdf',
      }),
      resource({
        id: 'cal-extra',
        courseId: 'calculus',
        category: 'additional-resources',
        title: 'Calculus Extra Practice',
        url: DRIVE_A,
      }),
    ];

    const dossiers = buildFinalPrepDossiers(resources);
    const calculus = dossiers.find((d) => d.course.id === 'calculus');
    expect(calculus).toBeDefined();
    expect(calculus?.resourceCount).toBe(5);
    expect(
      calculus?.sections.map((section) => section.resources.map((r) => r.id)),
    ).toEqual([
      ['cal-q'],
      ['cal-pdf'],
      ['cal-roadmap'],
      ['cal-scheme'],
      ['cal-extra'],
    ]);

    // Every other course stays empty: resources never leak across courses.
    for (const dossier of dossiers) {
      if (dossier.course.id === 'calculus') continue;
      expect(dossier.resourceCount).toBe(0);
      expect(
        dossier.sections.every((section) => section.resources.length === 0),
      ).toBe(true);
    }
  });

  it('sorts by order, then title, then id and keeps unordered items last', () => {
    const resources: FinalPrepResource[] = [
      resource({
        id: 'q-zeta',
        courseId: 'os',
        category: 'important-questions',
        title: 'Zeta questions',
        url: DRIVE_A,
        order: 2,
      }),
      resource({
        id: 'q-alpha',
        courseId: 'os',
        category: 'important-questions',
        title: 'Alpha questions',
        url: DRIVE_B,
        order: 1,
      }),
      resource({
        id: 'q-beta',
        courseId: 'os',
        category: 'important-questions',
        title: 'Beta questions',
        url: DRIVE_C,
      }),
      resource({
        id: 'q-gamma',
        courseId: 'os',
        category: 'important-questions',
        title: 'Gamma questions',
        url: DRIVE_D,
        order: 2,
      }),
      resource({
        id: 'q-alpha-2',
        courseId: 'os',
        category: 'important-questions',
        title: 'Alpha questions',
        url: DRIVE_E,
        order: 1,
      }),
    ];

    const originalOrder = resources.map((item) => item.id);
    const os = getFinalPrepDossier('os', resources);
    expect(os).not.toBeNull();
    expect(
      os?.sections[0].resources.map((item) => item.id),
    ).toEqual([
      'q-alpha',
      'q-alpha-2',
      'q-gamma',
      'q-zeta',
      'q-beta',
    ]);
    // Building dossiers never mutates the owner's source array.
    expect(resources.map((item) => item.id)).toEqual(originalOrder);
  });

  it('rejects invalid records, unsafe URLs, duplicates and lab-only ids', () => {
    const resources = [
      // Unknown course ids (including lab-style ids) are ignored.
      resource({
        id: 'bad-course',
        courseId: 'lab-os' as CourseId,
        category: 'important-questions',
        title: 'Lab OS',
        url: DRIVE_A,
      }),
      resource({
        id: 'bad-category',
        courseId: 'os',
        category: 'lectures' as FinalPrepCategoryId,
        title: 'Lectures',
        url: DRIVE_B,
      }),
      resource({
        id: 'blank-title',
        courseId: 'os',
        category: 'important-questions',
        title: '   ',
        url: DRIVE_C,
      }),
      resource({
        id: '   ',
        courseId: 'arch',
        category: 'paper-scheme',
        title: 'Missing ID',
        url: DRIVE_D,
      }),
      // Duplicate id across courses: only the first valid record survives.
      resource({
        id: 'dup-id',
        courseId: 'os',
        category: 'important-questions',
        title: 'First with id',
        url: DRIVE_A,
      }),
      resource({
        id: 'dup-id',
        courseId: 'web',
        category: 'pdf-materials',
        title: 'Second with id',
        url: DRIVE_B,
      }),
      // Duplicate URL inside the same course (Drive tracking params collapse).
      resource({
        id: 'dup-url-1',
        courseId: 'os',
        category: 'pdf-materials',
        title: 'Drive file first',
        url: 'https://drive.google.com/file/d/fp-dup-file/view',
      }),
      resource({
        id: 'dup-url-2',
        courseId: 'os',
        category: 'pdf-materials',
        title: 'Drive file duplicate',
        url: 'https://drive.google.com/file/d/fp-dup-file/view?usp=sharing',
      }),
      // The same file in another course is allowed (dedupe is per course).
      resource({
        id: 'dup-url-web',
        courseId: 'web',
        category: 'pdf-materials',
        title: 'Shared file for Web',
        url: 'https://drive.google.com/file/d/fp-dup-file/view',
      }),
      // Unsafe / non-external URL schemes are never rendered.
      resource({
        id: 'unsafe-js',
        courseId: 'stats',
        category: 'important-questions',
        title: 'JS URL',
        url: 'javascript:alert(1)',
      }),
      resource({
        id: 'unsafe-data',
        courseId: 'stats',
        category: 'important-questions',
        title: 'Data URL',
        url: 'data:text/html,<h1>x</h1>',
      }),
      resource({
        id: 'unsafe-ftp',
        courseId: 'stats',
        category: 'important-questions',
        title: 'FTP URL',
        url: 'ftp://example.edu/file.pdf',
      }),
      resource({
        id: 'unsafe-relative',
        courseId: 'stats',
        category: 'important-questions',
        title: 'Relative URL',
        url: '/relative/path.pdf',
      }),
      resource({
        id: 'unsafe-protocol-relative',
        courseId: 'stats',
        category: 'important-questions',
        title: 'Protocol relative',
        url: '//example.edu/file.pdf',
      }),
      resource({
        id: 'unsafe-mailto',
        courseId: 'stats',
        category: 'important-questions',
        title: 'Mailto URL',
        url: 'mailto:owner@example.edu',
      }),
      // Invalid optional metadata is dropped without dropping the resource.
      resource({
        id: 'bad-meta',
        courseId: 'automata',
        category: 'additional-resources',
        title: '  Trimmed title  ',
        description: '   ',
        url: 'https://example.edu/automata/extra.pdf',
        fileType: 'exe' as ResourceType,
        order: Number.NaN,
      }),
    ];

    const dossiers = buildFinalPrepDossiers(resources);
    const byId = new Map(dossiers.map((d) => [d.course.id, d]));

    // Valid associations survived regardless of invalid rows in the config.
    expect(
      byId.get('os')?.sections[0].resources.map((r) => r.id),
    ).toEqual(['dup-id']);
    expect(
      byId.get('os')?.sections[1].resources.map((r) => r.id),
    ).toEqual(['dup-url-1']);
    expect(
      byId.get('web')?.sections[1].resources.map((r) => r.id),
    ).toEqual(['dup-url-web']);
    expect(byId.get('web')?.resourceCount).toBe(1);

    const automata = byId.get('automata');
    expect(automata?.resourceCount).toBe(1);
    const meta = automata?.sections[4].resources[0];
    expect(meta?.title).toBe('Trimmed title');
    expect(meta?.description).toBeUndefined();
    expect(meta?.fileType).toBeUndefined();
    expect(meta?.order).toBeUndefined();
    expect('description' in (meta ?? {})).toBe(false);
    expect('fileType' in (meta ?? {})).toBe(false);
    expect('order' in (meta ?? {})).toBe(false);

    // Stats and arch have no valid resources at all.
    expect(byId.get('stats')?.resourceCount).toBe(0);
    expect(byId.get('arch')?.resourceCount).toBe(0);
  });

  it('resolves a single dossier and returns null for unknown courses', () => {
    expect(getFinalPrepDossier('os')).not.toBeNull();
    expect(getFinalPrepDossier('os')?.course.code).toBe('CS 321');
    expect(getFinalPrepDossier('unknown')).toBeNull();
    expect(getFinalPrepDossier(undefined)).toBeNull();
    expect(getFinalPrepDossier('lab-os')).toBeNull();
  });
});

describe('getFinalPrepResourceLink', () => {
  it('returns safe link metadata for Drive, Docs and external URLs', () => {
    expect(
      getFinalPrepResourceLink({ url: DRIVE_A }),
    ).toEqual({
      href: DRIVE_A,
      source: 'Google Drive',
      externalLabel: 'Open in Google Drive',
    });
    expect(
      getFinalPrepResourceLink({
        url: 'https://drive.google.com/drive/folders/folder-123',
      }),
    ).toEqual({
      href: 'https://drive.google.com/drive/folders/folder-123',
      source: 'Google Drive',
      externalLabel: 'Open folder in Google Drive',
    });
    expect(
      getFinalPrepResourceLink({
        url: 'https://docs.google.com/document/d/doc-123/edit',
      }),
    ).toEqual({
      href: 'https://docs.google.com/document/d/doc-123/edit',
      source: 'Google Docs',
      externalLabel: 'Open in Google Docs',
    });
    expect(
      getFinalPrepResourceLink({
        url: 'https://www.example.edu/final-notes.pdf',
      }),
    ).toEqual({
      href: 'https://www.example.edu/final-notes.pdf',
      source: 'example.edu',
      externalLabel: 'Open external link',
    });
  });

  it('returns null for unsafe, relative or malformed URLs', () => {
    const unsafe = [
      '',
      '   ',
      'javascript:alert(1)',
      'data:text/html,<h1>x</h1>',
      'mailto:owner@example.edu',
      'ftp://example.edu/file.pdf',
      '/final.pdf',
      '//drive.google.com/file/d/x/view',
      'http://',
    ];
    for (const url of unsafe) {
      expect(getFinalPrepResourceLink({ url })).toBeNull();
    }
  });
});
