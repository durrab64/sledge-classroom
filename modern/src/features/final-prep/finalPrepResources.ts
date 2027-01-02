// Final Prep persistence adapter.
//
// Final Prep documents reuse the existing resource architecture:
//   courses/{courseId}/{finalPrepCategoryId}/{fileId}
// i.e. the same `courses/{courseId}/{category}` subcollection shape the Admin
// repository already writes and the CourseRepository already reads. The five
// Final Prep category ids are disjoint from the legacy course categories, so
// ordinary course pages never query these collections.
//
// This module fans the five section reads out per course and maps the generic
// ResourceFile records into the Final Prep view model. The course/category are
// taken from the QUERY CONTEXT, never from document fields: legacy resource
// documents do not store courseId/category on the document (the path carries
// them), and the shared mapper applies legacy defaults.

import type {
  CourseId,
  ResourceCategory,
  ResourceFile,
  RepositoryResult,
} from '@/types';
import { COURSES } from '@/features/courses/courseData';
import { safeHttpUrl } from '@/lib/resourceUrl';
import {
  FINAL_PREP_CATEGORIES,
  type FinalPrepResource,
} from './finalPrepData';

/** Minimal reader surface satisfied by CourseRepository.listResources. */
export interface FinalPrepReader {
  listResources(
    courseId: CourseId,
    category: ResourceCategory,
  ): Promise<RepositoryResult<ResourceFile[]>>;
}

export interface FinalPrepScope {
  /** When provided, load only this course's five sections. */
  readonly courseId?: string;
}

/**
 * Map one stored resource to a Final Prep resource. Returns null when the
 * stored link is not a safe http(s) URL so a malformed/legacy value can never
 * become a clickable Final Prep link.
 */
export function mapStoredResourceToFinalPrep(
  file: ResourceFile,
  context: { courseId: CourseId; category: FinalPrepResource['category'] },
): FinalPrepResource | null {
  const url =
    safeHttpUrl(file.previewURL) || safeHttpUrl(file.url) || '';
  if (!url) return null;

  const title = file.name?.trim() || 'Untitled resource';
  const description = file.description?.trim();

  return {
    id: file.id,
    courseId: context.courseId,
    category: context.category,
    title,
    ...(description ? { description } : {}),
    url,
    ...(file.type ? { fileType: file.type } : {}),
  };
}

async function fetchCourseFinalPrep(
  reader: FinalPrepReader,
  courseId: CourseId,
): Promise<FinalPrepResource[]> {
  const sections = await Promise.all(
    FINAL_PREP_CATEGORIES.map(async (category) => {
      const result = await reader.listResources(courseId, category.id);
      if (result.error) {
        throw new Error(result.error.message);
      }
      return (result.data ?? [])
        .map((file) =>
          mapStoredResourceToFinalPrep(file, {
            courseId,
            category: category.id,
          }),
        )
        .filter((resource): resource is FinalPrepResource => resource !== null);
    }),
  );
  return sections.flat();
}

/**
 * Load Final Prep resources.
 *
 * - With `courseId`: the five section collections for that course only.
 * - Without: every canonical academic course (used for landing counts).
 *
 * Unknown course ids resolve to an empty list; the page then renders its
 * dedicated "Dossier not found" state.
 */
export async function fetchFinalPrepResources(
  reader: FinalPrepReader,
  scope: FinalPrepScope = {},
): Promise<FinalPrepResource[]> {
  if (scope.courseId) {
    const course = COURSES.find((entry) => entry.id === scope.courseId);
    if (!course) return [];
    return fetchCourseFinalPrep(reader, course.id);
  }

  const perCourse = await Promise.all(
    COURSES.map((course) => fetchCourseFinalPrep(reader, course.id)),
  );
  return perCourse.flat();
}
