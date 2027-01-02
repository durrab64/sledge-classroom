// React binding for the Final Prep read path.
//
// The route containers use this hook; the presentational pages stay
// prop-driven so unit tests and fixtures never touch Firebase.

import { useCallback, useEffect, useState } from 'react';
import { db } from '@/services/firebase';
import { CourseRepository } from '@/services/repositories/courseRepository';
import type { FinalPrepResource } from './finalPrepData';
import {
  fetchFinalPrepResources,
  type FinalPrepReader,
} from './finalPrepResources';

const defaultReader: FinalPrepReader = new CourseRepository({ firestore: db });

export type FinalPrepResourcesStatus = 'loading' | 'success' | 'error';

export interface FinalPrepResourcesState {
  status: FinalPrepResourcesStatus;
  resources: readonly FinalPrepResource[];
  error: string | null;
  reload: () => void;
}

export function useFinalPrepResources(options: {
  courseId?: string;
  reader?: FinalPrepReader;
} = {}): FinalPrepResourcesState {
  const { courseId, reader = defaultReader } = options;
  const [status, setStatus] = useState<FinalPrepResourcesStatus>('loading');
  const [resources, setResources] = useState<readonly FinalPrepResource[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setError(null);

    fetchFinalPrepResources(reader, { courseId })
      .then((loaded) => {
        if (cancelled) return;
        setResources(loaded);
        setStatus('success');
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setResources([]);
        setError(
          caught instanceof Error && caught.message
            ? caught.message
            : 'Final Prep materials could not be loaded.',
        );
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [reader, courseId, reloadToken]);

  const reload = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  return { status, resources, error, reload };
}
