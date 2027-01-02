// Final Prep route barrel. The stylesheet is imported here so it ships with
// the lazy feature chunk instead of the initial application stylesheet.
//
// `FinalPrepRoute` / `FinalPrepCourseRoute` are the data-connected containers
// the router lazy-loads. The presentational pages remain exported for tests
// and fixtures with injected `resources`.

import { useParams } from 'react-router-dom';
import './final-prep.css';

import { FinalPrepPage } from './FinalPrepPage';
import { FinalPrepCoursePage } from './FinalPrepCoursePage';
import { useFinalPrepResources } from './useFinalPrepResources';

export function FinalPrepRoute() {
  const { status, resources, error, reload } = useFinalPrepResources();
  return (
    <FinalPrepPage
      resources={resources}
      loading={status === 'loading'}
      error={status === 'error' ? error : null}
      onRetry={reload}
    />
  );
}

export function FinalPrepCourseRoute() {
  const params = useParams<{ courseId?: string }>();
  const courseId = params.courseId;
  const { status, resources, error, reload } = useFinalPrepResources({
    courseId,
  });
  return (
    <FinalPrepCoursePage
      courseId={courseId}
      resources={resources}
      loading={status === 'loading'}
      error={status === 'error' ? error : null}
      onRetry={reload}
    />
  );
}
