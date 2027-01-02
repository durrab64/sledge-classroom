// Destination + category presentation helpers for the unified Admin uploader.
//
// The Admin resource browser and the Add Resource dialog share one destination
// model: ordinary course resources (the legacy six category collections) and
// Final Prep resources (the five Final Prep section collections). Both live
// under the same `courses/{courseId}/{category}` Firestore path shape, so the
// same repository methods, rules and edit/delete conventions apply.

import type {
  FileCategory,
  FinalPrepCategoryId,
  ResourceCategory,
  ResourceDestination,
} from '@/types';
import { FINAL_PREP_CATEGORIES } from '@/features/final-prep/finalPrepData';
import { CATEGORY_ICONS, CATEGORY_LABELS } from './adminResource';

export interface DestinationOption {
  readonly value: ResourceDestination;
  readonly label: string;
  readonly hint: string;
}

export const RESOURCE_DESTINATION_OPTIONS: readonly DestinationOption[] = [
  {
    value: 'regular',
    label: 'Regular Course Resources',
    hint: 'Lectures, papers, related material and lab sections.',
  },
  {
    value: 'final-prep',
    label: 'Final Prep',
    hint: 'Final-examination material shown in the Final Preparation section.',
  },
];

export function isFinalPrepCategory(
  category: ResourceCategory,
): category is FinalPrepCategoryId {
  return FINAL_PREP_CATEGORIES.some((entry) => entry.id === category);
}

/** Human label for either a legacy category or a Final Prep section id. */
export function categoryLabel(category: ResourceCategory): string {
  if (isFinalPrepCategory(category)) {
    return (
      FINAL_PREP_CATEGORIES.find((entry) => entry.id === category)?.title ??
      category
    );
  }
  return CATEGORY_LABELS[category as FileCategory] ?? category;
}

/** Icon class for either a legacy category or a Final Prep section id. */
export function categoryIcon(category: ResourceCategory): string {
  if (isFinalPrepCategory(category)) {
    return (
      FINAL_PREP_CATEGORIES.find((entry) => entry.id === category)?.icon ??
      'fas fa-folder-open'
    );
  }
  return CATEGORY_ICONS[category as FileCategory] ?? 'fas fa-folder';
}

/** The five Final Prep category options for selects. */
export function finalPrepCategoryOptions(): readonly {
  value: FinalPrepCategoryId;
  label: string;
}[] {
  return FINAL_PREP_CATEGORIES.map((entry) => ({
    value: entry.id,
    label: entry.title,
  }));
}

/** First category for a destination (used when switching destinations). */
export function defaultCategoryForDestination(
  destination: ResourceDestination,
  regularFallback: FileCategory,
): ResourceCategory {
  return destination === 'final-prep'
    ? FINAL_PREP_CATEGORIES[0].id
    : regularFallback;
}
