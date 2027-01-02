// Final Prep data layer.
//
// Final Prep is a dedicated final-examination space that is separate from the
// ordinary course resources (lectures, past papers, related material and labs).
// It reads the canonical academic course catalogue from `courseData.ts` and
// only renders materials that the owner explicitly configures below.
//
// Adding a resource later
// -----------------------
// 1. Upload the document manually to Google Drive (no upload UI or Drive API
//    is involved in the app).
// 2. Add one typed record to `FINAL_PREP_RESOURCES` with a unique `id`, the
//    canonical `courseId` (stats, automata, calculus, os, web, arch), one of
//    the five `category` ids, a title, the real URL, and optionally a short
//    description, `fileType` and display `order` (lower numbers appear first).
// 3. Rebuild/redeploy through the normal release process.
//
// Records are validated when the page renders: unknown course ids, unknown
// categories, empty titles, non-http(s) URLs, duplicate ids and duplicate URLs
// (per course) are ignored. Nothing is fetched from Firebase or Google Drive
// and no resource is ever invented.
//
// This module is imported only by the lazy Final Prep route, so the resource
// configuration stays out of the initial application bundle.

import { COURSES } from '@/features/courses/courseData';
import {
  normalizeResourceKey,
  parseResourceUrl,
  safeHttpUrl,
} from '@/lib/resourceUrl';
import type {
  Course,
  CourseId,
  FinalPrepCategoryId,
  ResourceType,
} from '@/types';

export type { FinalPrepCategoryId };

// ---- Categories -----------------------------------------------------------

export const FINAL_PREP_CATEGORIES = [
  {
    id: 'important-questions',
    index: '01',
    title: 'Important Questions',
    tagline: 'Practice',
    icon: 'fas fa-circle-question',
    description:
      'Selected questions, question collections, revision questions and examiner-relevant practice material.',
  },
  {
    id: 'pdf-materials',
    index: '02',
    title: 'PDF Materials',
    tagline: 'Reading',
    icon: 'fas fa-file-pdf',
    description:
      'Final-preparation PDFs, lecture selections, revision documents and other relevant reading material.',
  },
  {
    id: 'preparation-roadmap',
    index: '03',
    title: 'Preparation Roadmap',
    tagline: 'Plan',
    icon: 'fas fa-route',
    description:
      'Preparation schedules, study sequences, topic priorities and revision roadmaps.',
  },
  {
    id: 'paper-scheme',
    index: '04',
    title: 'Paper Scheme',
    tagline: 'Structure',
    icon: 'fas fa-file-signature',
    description:
      'Examination structure, paper patterns, marks distribution, official schemes and relevant instructions.',
  },
  {
    id: 'additional-resources',
    index: '05',
    title: 'Additional Resources',
    tagline: 'More',
    icon: 'fas fa-layer-group',
    description:
      'Other final-examination-specific material that does not fit the sections above.',
  },
] as const;

export type FinalPrepCategory = (typeof FINAL_PREP_CATEGORIES)[number];

// ---- Resource configuration ----------------------------------------------

export interface FinalPrepResource {
  /** Stable resource ID (must be unique across Final Prep). */
  readonly id: string;
  /** Canonical academic course ID from `COURSES` (never a lab section). */
  readonly courseId: CourseId;
  /** One of the five Final Prep sections. */
  readonly category: FinalPrepCategoryId;
  /** Human-readable title shown on the resource row. */
  readonly title: string;
  /** Optional short description. */
  readonly description?: string;
  /** Google Drive URL or another external http(s) resource URL. */
  readonly url: string;
  /** Optional file type using the existing resource format model. */
  readonly fileType?: ResourceType;
  /** Optional display order inside its category (lower numbers first). */
  readonly order?: number;
}

/**
 * Owner-maintained Final Prep resources.
 *
 * Empty on purpose: the owner will upload documents to Google Drive later
 * and add the real metadata here. Do not invent placeholder URLs. The example
 * below is commented out so no fake resource is ever rendered.
 */
export const FINAL_PREP_RESOURCES: readonly FinalPrepResource[] = [
  // {
  //   id: 'os-final-important-questions',
  //   courseId: 'os',
  //   category: 'important-questions',
  //   title: 'Operating Systems — Final Important Questions',
  //   description: 'Selected short and long questions for the final examination.',
  //   url: 'https://drive.google.com/file/d/<REAL_FILE_ID>/view',
  //   fileType: 'pdf',
  //   order: 1,
  // },
];

export const FINAL_PREP_EMPTY_COURSE_MESSAGE =
  'Preparation materials are being organized.';
export const FINAL_PREP_EMPTY_SECTION_MESSAGE =
  'No resources have been added to this section yet.';

/** Additive Firestore marker stored on Final Prep documents. */
export const FINAL_PREP_DESTINATION = 'final-prep' as const;

/** Runtime guard for the five Final Prep subcollection ids. */
export function isFinalPrepCategoryId(
  value: unknown,
): value is FinalPrepCategoryId {
  return (
    typeof value === 'string' &&
    FINAL_PREP_CATEGORIES.some((category) => category.id === value)
  );
}

// ---- View-model helpers ---------------------------------------------------

export interface FinalPrepSection {
  readonly category: FinalPrepCategory;
  readonly resources: readonly FinalPrepResource[];
}

export interface FinalPrepDossier {
  readonly course: Course;
  readonly sections: readonly FinalPrepSection[];
  readonly resourceCount: number;
}

const CATEGORY_BY_ID = new Map<string, FinalPrepCategory>(
  FINAL_PREP_CATEGORIES.map((category) => [category.id, category]),
);

const RESOURCE_TYPES: readonly ResourceType[] = [
  'pdf',
  'ppt',
  'doc',
  'sheet',
  'code',
  'zip',
  'link',
];

export function getFinalPrepCategory(
  categoryId: string,
): FinalPrepCategory | null {
  return CATEGORY_BY_ID.get(categoryId) ?? null;
}

/**
 * The canonical academic course catalogue for Final Prep.
 *
 * Uses `COURSES` directly (no duplicated course records) and never
 * `LAB_COURSES`: lab sections are not Final Prep destinations. Courses that
 * also have a lab component remain academic courses and appear once.
 */
export function getFinalPrepCourses(): readonly Course[] {
  return COURSES;
}

function normalizeExternalUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  // Only absolute http(s) links are external resources. This rejects
  // javascript:, data:, mailto:, relative paths and malformed strings.
  if (!/^https?:\/\//i.test(trimmed)) return '';
  return safeHttpUrl(trimmed);
}

function isResourceType(value: unknown): value is ResourceType {
  return (
    typeof value === 'string' &&
    (RESOURCE_TYPES as readonly string[]).includes(value)
  );
}

function compareResources(a: FinalPrepResource, b: FinalPrepResource): number {
  const aOrdered = a.order !== undefined;
  const bOrdered = b.order !== undefined;
  if (aOrdered !== bOrdered) return aOrdered ? -1 : 1;
  if (aOrdered && bOrdered) {
    const byOrder = (a.order as number) - (b.order as number);
    if (byOrder !== 0) return byOrder;
  }
  const byTitle = a.title.localeCompare(b.title, undefined, {
    sensitivity: 'base',
  });
  return byTitle !== 0 ? byTitle : a.id.localeCompare(b.id);
}

interface DraftSection {
  category: FinalPrepCategory;
  resources: FinalPrepResource[];
}

/**
 * Build one dossier per canonical academic course, with all five categories
 * in their canonical order. Only explicitly configured, valid resources are
 * included. Duplicate records are dropped so a document can never render
 * twice.
 */
export function buildFinalPrepDossiers(
  resources: readonly FinalPrepResource[] = FINAL_PREP_RESOURCES,
): FinalPrepDossier[] {
  const courses = getFinalPrepCourses();
  const courseIds = new Set<string>(courses.map((course) => course.id));

  const drafts = new Map<
    string,
    { course: Course; sections: Map<FinalPrepCategoryId, DraftSection> }
  >();
  for (const course of courses) {
    const sections = new Map<FinalPrepCategoryId, DraftSection>();
    for (const category of FINAL_PREP_CATEGORIES) {
      sections.set(category.id, { category, resources: [] });
    }
    drafts.set(course.id, { course, sections });
  }

  const seenIds = new Set<string>();
  const seenUrls = new Map<string, Set<string>>();

  for (const resource of resources) {
    if (!resource || typeof resource !== 'object') continue;

    const id = typeof resource.id === 'string' ? resource.id.trim() : '';
    const title =
      typeof resource.title === 'string' ? resource.title.trim() : '';
    if (!id || !title || seenIds.has(id)) continue;

    const courseId = resource.courseId as string;
    const draft = drafts.get(courseId);
    if (!draft || !courseIds.has(courseId)) continue;

    const category = CATEGORY_BY_ID.get(resource.category as string);
    const section = category
      ? draft.sections.get(category.id as FinalPrepCategoryId)
      : undefined;
    if (!section) continue;

    const url = normalizeExternalUrl(resource.url);
    if (!url) continue;
    const urlKey = normalizeResourceKey(url);
    if (!urlKey) continue;

    let courseUrls = seenUrls.get(courseId);
    if (!courseUrls) {
      courseUrls = new Set<string>();
      seenUrls.set(courseId, courseUrls);
    }
    if (courseUrls.has(urlKey)) continue;

    const description =
      typeof resource.description === 'string'
        ? resource.description.trim()
        : '';
    const fileType = isResourceType(resource.fileType)
      ? resource.fileType
      : undefined;
    const order =
      typeof resource.order === 'number' && Number.isFinite(resource.order)
        ? resource.order
        : undefined;

    seenIds.add(id);
    courseUrls.add(urlKey);

    section.resources.push({
      id,
      courseId: resource.courseId,
      category: section.category.id,
      title,
      ...(description ? { description } : {}),
      url,
      ...(fileType ? { fileType } : {}),
      ...(order !== undefined ? { order } : {}),
    });
  }

  return courses.map((course) => {
    const draft = drafts.get(course.id)!;
    const sections: FinalPrepSection[] = FINAL_PREP_CATEGORIES.map(
      (category) => {
        const section = draft.sections.get(category.id)!;
        const sorted = [...section.resources].sort(compareResources);
        return { category, resources: sorted };
      },
    );
    return {
      course,
      sections,
      resourceCount: sections.reduce(
        (total, section) => total + section.resources.length,
        0,
      ),
    };
  });
}

export function getFinalPrepDossier(
  courseId: string | undefined,
  resources: readonly FinalPrepResource[] = FINAL_PREP_RESOURCES,
): FinalPrepDossier | null {
  if (!courseId) return null;
  return (
    buildFinalPrepDossiers(resources).find(
      (dossier) => dossier.course.id === courseId,
    ) ?? null
  );
}

export interface FinalPrepResourceLinkInfo {
  readonly href: string;
  readonly source: string;
  readonly externalLabel: string;
}

/**
 * Link metadata for a validated resource. Returns null for anything that is
 * not a safe absolute http(s) URL so components never render a dead link.
 */
export function getFinalPrepResourceLink(
  resource: Pick<FinalPrepResource, 'url'>,
): FinalPrepResourceLinkInfo | null {
  const href = normalizeExternalUrl(resource.url);
  if (!href) return null;
  const parsed = parseResourceUrl(href);
  if (parsed.kind === 'invalid' || !parsed.url) return null;
  return {
    href: parsed.url,
    source: parsed.source,
    externalLabel: parsed.externalLabel,
  };
}
