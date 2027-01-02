// Final Prep course dossier page.
//
// Resolves the course from the canonical catalogue and shows five clearly
// separated categories. Only explicitly configured resources appear; every
// empty category (and an entirely empty course) renders a polished, honest
// empty state.

import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { pad2 } from '@/features/courses/courseData';
import {
  FINAL_PREP_EMPTY_COURSE_MESSAGE,
  FINAL_PREP_EMPTY_SECTION_MESSAGE,
  FINAL_PREP_RESOURCES,
  getFinalPrepDossier,
  type FinalPrepResource,
} from './finalPrepData';
import { FinalPrepResourceRow } from './FinalPrepResourceRow';

export interface FinalPrepCoursePageProps {
  /** Optional course override used by tests. */
  courseId?: string;
  /** Optional resource override used by tests. */
  resources?: readonly FinalPrepResource[];
  /** True while the live Firestore read is in flight. */
  loading?: boolean;
  /** Read error message, when the live read failed. */
  error?: string | null;
  /** Retry callback for the error state. */
  onRetry?: () => void;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function jumpToSection(categoryId: string): void {
  const section = document.getElementById(`final-prep-${categoryId}`);
  if (!section) return;
  if (typeof section.scrollIntoView === 'function') {
    section.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }
  const heading = section.querySelector<HTMLElement>(
    '[data-fp-section-heading]',
  );
  if (heading) {
    try {
      heading.focus({ preventScroll: true });
    } catch {
      heading.focus();
    }
  }
}

function FinalPrepMissingCourse({ courseId }: { courseId?: string }) {
  return (
    <section
      className="page page-final-prep active"
      id="page-final-prep"
      aria-labelledby="final-prep-missing-title"
    >
      <header className="fp-hero fp-hero--compact">
        <div className="fp-hero-atmosphere" aria-hidden="true">
          <span className="fp-hero-grid" />
          <span className="fp-hero-watermark" lang="ja" aria-hidden="true">
            最終準備
          </span>
        </div>
        <div className="fp-shell fp-hero-inner">
          <Link className="fp-back" to="/final-prep">
            <i className="fas fa-arrow-left" aria-hidden="true" /> All Final
            Prep courses
          </Link>
          <p className="fp-eyebrow">
            <span className="fp-eyebrow-chapter">Examination Dossier</span>
            <span className="fp-eyebrow-rule" aria-hidden="true" />
            <span>Final Preparation</span>
          </p>
          <h1
            className="fp-hero-title fp-hero-title--course"
            id="final-prep-missing-title"
          >
            Dossier not found
          </h1>
          <p className="fp-hero-tagline fp-hero-tagline--course">
            This course is not part of the Final Prep catalogue.
          </p>
        </div>
      </header>

      <div className="fp-shell fp-body fp-body--course">
        <div className="fp-unknown" role="status">
          <p className="fp-unknown-kicker">Unknown course</p>
          <h2 className="fp-unknown-title">
            No Final Prep dossier matches that course.
          </h2>
          <p className="fp-unknown-copy">
            Final Prep dossiers are available for academic courses in the
            current catalogue only. Lab sections stay on the Labs page and do
            not have Final Prep dossiers.
          </p>
          {courseId ? (
            <p className="fp-unknown-request">
              Requested: <code>{courseId}</code>
            </p>
          ) : null}
          <Link className="fp-unknown-link" to="/final-prep">
            Browse all Final Prep courses{' '}
            <i className="fas fa-arrow-right" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function FinalPrepCoursePage({
  courseId,
  resources = FINAL_PREP_RESOURCES,
  loading = false,
  error = null,
  onRetry,
}: FinalPrepCoursePageProps) {
  const params = useParams<{ courseId?: string }>();
  const resolvedCourseId = courseId ?? params.courseId;
  const dossier = useMemo(
    () => getFinalPrepDossier(resolvedCourseId, resources),
    [resolvedCourseId, resources],
  );

  if (!dossier) {
    return <FinalPrepMissingCourse courseId={resolvedCourseId} />;
  }

  const { course, sections, resourceCount } = dossier;

  return (
    <section
      className="page page-final-prep active"
      id="page-final-prep"
      aria-labelledby="final-prep-course-title"
    >
      <header
        className="fp-hero fp-hero--course"
        style={{ ['--fp-course-accent' as string]: course.color }}
      >
        <div className="fp-hero-atmosphere" aria-hidden="true">
          <span className="fp-hero-grid" />
          <span
            className="fp-hero-watermark fp-hero-watermark--icon"
            aria-hidden="true"
          >
            <i className={course.icon} />
          </span>
        </div>
        <div className="fp-shell fp-hero-inner">
          <Link className="fp-back" to="/final-prep">
            <i className="fas fa-arrow-left" aria-hidden="true" /> All Final
            Prep courses
          </Link>
          <p className="fp-eyebrow">
            <span className="fp-eyebrow-chapter">Final Examination Dossier</span>
            <span className="fp-eyebrow-rule" aria-hidden="true" />
            <span>{course.code}</span>
          </p>
          <div className="fp-course-hero-row">
            <span className="fp-course-crest" aria-hidden="true">
              <i className={course.icon} />
            </span>
            <div className="fp-course-hero-copy">
              <h1
                className="fp-hero-title fp-hero-title--course"
                id="final-prep-course-title"
              >
                {course.name}
              </h1>
              <p className="fp-hero-tagline fp-hero-tagline--course">
                {course.description}
              </p>
            </div>
          </div>
          <dl className="fp-hero-stats" aria-label={`${course.name} overview`}>
            <div className="fp-stat">
              <dt>Course</dt>
              <dd>{course.code}</dd>
            </div>
            <div className="fp-stat">
              <dt>Sections</dt>
              <dd>{pad2(sections.length)}</dd>
            </div>
            <div className="fp-stat">
              <dt>Materials</dt>
              <dd aria-live="polite">
                {loading ? '––' : pad2(resourceCount)}
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <div className="fp-shell fp-body fp-body--course">
        {!loading && !error && resourceCount === 0 ? (
          <div className="fp-course-empty" role="status">
            <span className="fp-course-empty-icon" aria-hidden="true">
              <i className="fas fa-folder-open" />
            </span>
            <div>
              <p className="fp-course-empty-kicker">Dossier Status</p>
              <p className="fp-course-empty-title">
                {FINAL_PREP_EMPTY_COURSE_MESSAGE}
              </p>
              <p className="fp-course-empty-copy">
                The five sections below are ready. They will fill as
                final-examination material is added by the course owner.
              </p>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="fp-status fp-status--error" role="alert">
            <i className="fas fa-cloud-exclamation" aria-hidden="true" />
            <div className="fp-status-copy">
              <p className="fp-status-title">
                Final Prep materials could not be loaded
              </p>
              <p className="fp-status-message">{error}</p>
            </div>
            {onRetry ? (
              <button
                type="button"
                className="btn btn-outline btn-sm fp-status-retry"
                onClick={onRetry}
              >
                <i className="fas fa-redo" aria-hidden="true" /> Retry
              </button>
            ) : null}
          </div>
        ) : null}

        {!error ? (
          <nav className="fp-section-nav" aria-label="Final Prep sections">
            {sections.map(({ category, resources: categoryResources }) => (
            <button
              key={category.id}
              type="button"
              className="fp-section-jump"
              aria-label={`Jump to ${category.title}`}
              aria-controls={`final-prep-${category.id}`}
              onClick={() => jumpToSection(category.id)}
            >
              <span className="fp-section-jump-top" aria-hidden="true">
                <span className="fp-section-jump-index">{category.index}</span>
                <span className="fp-section-jump-count">
                  {pad2(categoryResources.length)}
                </span>
              </span>
              <span className="fp-section-jump-title" aria-hidden="true">
                <i className={category.icon} /> {category.title}
              </span>
            </button>
            ))}
          </nav>
        ) : null}

        {!error ? (
          <div className="fp-sections" aria-busy={loading}>
          {sections.map(({ category, resources: categoryResources }) => {
            const titleId = `final-prep-${category.id}-title`;
            return (
              <section
                key={category.id}
                id={`final-prep-${category.id}`}
                className="fp-category"
                data-category-id={category.id}
                aria-labelledby={titleId}
              >
                <header className="fp-category-head">
                  <div className="fp-category-head-main">
                    <span className="fp-category-index" aria-hidden="true">
                      {category.index}
                    </span>
                    <div>
                      <h2
                        className="fp-category-title"
                        id={titleId}
                        data-fp-section-heading
                        tabIndex={-1}
                      >
                        <i className={category.icon} aria-hidden="true" />
                        <span>{category.title}</span>
                      </h2>
                      <p className="fp-category-desc">{category.description}</p>
                    </div>
                  </div>
                  <span className="fp-category-count">
                    {categoryResources.length === 0
                      ? loading
                        ? 'Checking…'
                        : 'Awaiting materials'
                      : `${pad2(categoryResources.length)} ${
                          categoryResources.length === 1
                            ? 'resource'
                            : 'resources'
                        }`}
                  </span>
                </header>

                {categoryResources.length > 0 ? (
                  <ul className="fp-resource-list">
                    {categoryResources.map((resource) => (
                      <FinalPrepResourceRow
                        key={resource.id}
                        resource={resource}
                      />
                    ))}
                  </ul>
                ) : loading ? (
                  <div className="fp-category-loading" aria-busy="true">
                    <span className="fp-skeleton-row" aria-hidden="true" />
                    <span className="fp-skeleton-row" aria-hidden="true" />
                  </div>
                ) : (
                  <div className="fp-category-empty">
                    <i className="fas fa-inbox" aria-hidden="true" />
                    <p>{FINAL_PREP_EMPTY_SECTION_MESSAGE}</p>
                  </div>
                )}
              </section>
            );
          })}
          </div>
        ) : null}

        <p className="fp-curation-note">
          <i className="fas fa-circle-info" aria-hidden="true" />
          <span>
            These sections list only final-examination material explicitly added
            by the course owner. Ordinary lectures, past papers and lab
            resources stay in their own sections.
          </span>
        </p>
      </div>
    </section>
  );
}
