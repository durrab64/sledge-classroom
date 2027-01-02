// Final Prep landing page.
//
// Lists every academic course from the canonical COURSES registry (never lab
// sections) and explains the five-section dossier structure. The page renders
// honestly with zero configured materials: no fabricated cards or links.

import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { pad2 } from '@/features/courses/courseData';
import {
  FINAL_PREP_CATEGORIES,
  FINAL_PREP_RESOURCES,
  buildFinalPrepDossiers,
  type FinalPrepResource,
} from './finalPrepData';

export interface FinalPrepPageProps {
  /** Optional override used by tests; defaults to the owner-maintained list. */
  resources?: readonly FinalPrepResource[];
  /** True while the live Firestore read is in flight. */
  loading?: boolean;
  /** Read error message, when the live read failed. */
  error?: string | null;
  /** Retry callback for the error state. */
  onRetry?: () => void;
}

export function FinalPrepPage({
  resources = FINAL_PREP_RESOURCES,
  loading = false,
  error = null,
  onRetry,
}: FinalPrepPageProps) {
  const dossiers = useMemo(
    () => buildFinalPrepDossiers(resources),
    [resources],
  );
  const totalMaterials = dossiers.reduce(
    (total, dossier) => total + dossier.resourceCount,
    0,
  );

  return (
    <section
      className="page page-final-prep active"
      id="page-final-prep"
      aria-labelledby="final-prep-title"
    >
      <header className="fp-hero">
        <div className="fp-hero-atmosphere" aria-hidden="true">
          <span className="fp-hero-grid" />
          <span className="fp-hero-watermark" lang="ja" aria-hidden="true">
            最終準備
          </span>
        </div>
        <div className="fp-shell fp-hero-inner">
          <p className="fp-eyebrow">
            <span className="fp-eyebrow-chapter">Examination Dossier</span>
            <span className="fp-eyebrow-rule" aria-hidden="true" />
            <span>Final Preparation</span>
          </p>
          <h1 className="fp-hero-title" id="final-prep-title">
            Final <span className="fp-hero-title-accent">Preparation</span>
          </h1>
          <p className="fp-hero-tagline">
            Everything you need. Nothing you don&apos;t.
          </p>
          <p className="fp-hero-lede">
            A focused space for final-examination material, organised by course
            and kept separate from the everyday coursework archive. Choose a
            course to open its dossier.
          </p>
          <dl className="fp-hero-stats" aria-label="Final Prep overview">
            <div className="fp-stat">
              <dt>Courses</dt>
              <dd>{pad2(dossiers.length)}</dd>
            </div>
            <div className="fp-stat">
              <dt>Sections</dt>
              <dd>{pad2(FINAL_PREP_CATEGORIES.length)}</dd>
            </div>
            <div className="fp-stat">
              <dt>Materials</dt>
              <dd aria-live="polite">
                {loading ? '––' : pad2(totalMaterials)}
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <div className="fp-shell fp-body">
        <section
          className="fp-directory"
          aria-labelledby="fp-directory-title"
        >
          <div className="fp-section-head">
            <div>
              <p className="fp-section-kicker">Course Dossiers</p>
              <h2 className="fp-section-title" id="fp-directory-title">
                Choose your course
              </h2>
            </div>
            <p className="fp-section-note">
              {pad2(dossiers.length)} academic{' '}
              {dossiers.length === 1 ? 'course' : 'courses'} · one dossier each
            </p>
          </div>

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

          {loading ? (
            <p className="fp-status fp-status--loading" role="status">
              <i className="fas fa-spinner fa-spin" aria-hidden="true" />
              Checking the Final Prep archive…
            </p>
          ) : null}

          <div className="fp-course-grid" aria-busy={loading}>
            {dossiers.map(({ course, resourceCount }, index) => (
              <Link
                key={course.id}
                to={`/final-prep/${course.id}`}
                className="fp-course-card"
                data-course-id={course.id}
                style={{ ['--fp-course-accent' as string]: course.color }}
                aria-label={`Open Final Prep dossier for ${course.name}, ${course.code}`}
              >
                <span className="fp-course-card-top">
                  <span className="fp-course-index">
                    Dossier {pad2(index + 1)}
                  </span>
                  <span className="fp-course-code">{course.code}</span>
                </span>
                <span className="fp-course-card-main">
                  <span className="fp-course-icon" aria-hidden="true">
                    <i className={course.icon} />
                  </span>
                  <h3 className="fp-course-name">{course.name}</h3>
                </span>
                <span className="fp-course-desc">{course.description}</span>
                <span className="fp-course-card-foot">
                  <span
                    className="fp-course-status"
                    data-has-resources={resourceCount > 0 ? 'true' : 'false'}
                    data-loading={loading ? 'true' : 'false'}
                  >
                    {loading
                      ? 'Checking…'
                      : resourceCount > 0
                        ? `${pad2(resourceCount)} ${
                            resourceCount === 1 ? 'material' : 'materials'
                          } filed`
                        : 'Being organized'}
                  </span>
                  <span className="fp-course-open">
                    Open dossier <span aria-hidden="true">→</span>
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="fp-register" aria-labelledby="fp-register-title">
          <div className="fp-section-head">
            <div>
              <p className="fp-section-kicker">Five Sections</p>
              <h2 className="fp-section-title" id="fp-register-title">
                Inside every dossier
              </h2>
            </div>
            <p className="fp-section-note">
              Separate from lectures, past papers and lab material
            </p>
          </div>

          <ol className="fp-category-register">
            {FINAL_PREP_CATEGORIES.map((category) => (
              <li className="fp-register-row" key={category.id}>
                <span className="fp-register-index">{category.index}</span>
                <span className="fp-register-icon" aria-hidden="true">
                  <i className={category.icon} />
                </span>
                <span className="fp-register-copy">
                  <span className="fp-register-title">{category.title}</span>
                  <span className="fp-register-desc">
                    {category.description}
                  </span>
                </span>
                <span className="fp-register-tag">{category.tagline}</span>
              </li>
            ))}
          </ol>

          <p className="fp-register-note">
            <i className="fas fa-circle-info" aria-hidden="true" />
            <span>
              Final Prep only lists material the course owner adds here
              explicitly. It never pulls ordinary course resources or lab
              documents in automatically.
            </span>
          </p>
        </section>
      </div>
    </section>
  );
}
