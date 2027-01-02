import { describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import type {
  CourseId,
  RepositoryResult,
  ResourceCategory,
  ResourceFile,
} from '@/types';
import { repositorySuccess } from '@/types';
import {
  fetchFinalPrepResources,
  mapStoredResourceToFinalPrep,
  type FinalPrepReader,
} from '@/features/final-prep/finalPrepResources';
import { useFinalPrepResources } from '@/features/final-prep/useFinalPrepResources';
import { FINAL_PREP_CATEGORIES } from '@/features/final-prep/finalPrepData';

function storedFile(overrides: Partial<ResourceFile> = {}): ResourceFile {
  return {
    id: 'doc-1',
    // Legacy documents default to stats through the shared mapper; the
    // adapter must prefer query context over these fields.
    courseId: 'stats',
    category: 'lectures',
    name: 'Stored title',
    url: 'https://drive.google.com/file/d/FILE/view',
    previewURL: 'https://drive.google.com/file/d/FILE/view?usp=sharing',
    downloadURL: 'https://drive.google.com/uc?export=download&id=FILE',
    type: 'pdf',
    description: 'A note',
    date: 'Jan 2, 2027',
    createdAt: null,
    ...overrides,
  };
}

function createReader(
  filesByKey: Record<string, ResourceFile[]> = {},
): FinalPrepReader & { listResources: ReturnType<typeof vi.fn> } {
  const listResources = vi.fn(
    async (
      courseId: CourseId,
      category: ResourceCategory,
    ): Promise<RepositoryResult<ResourceFile[]>> =>
      repositorySuccess(filesByKey[`${courseId}:${category}`] ?? []),
  );
  return { listResources };
}

describe('mapStoredResourceToFinalPrep', () => {
  it('uses query-context course/category and the safe preview link', () => {
    const mapped = mapStoredResourceToFinalPrep(storedFile(), {
      courseId: 'os',
      category: 'paper-scheme',
    });
    expect(mapped).toMatchObject({
      id: 'doc-1',
      courseId: 'os',
      category: 'paper-scheme',
      title: 'Stored title',
      description: 'A note',
      fileType: 'pdf',
    });
    expect(mapped?.url).toBe(
      'https://drive.google.com/file/d/FILE/view?usp=sharing',
    );
  });

  it('falls back to the canonical url when preview is missing', () => {
    const mapped = mapStoredResourceToFinalPrep(
      storedFile({ previewURL: '' }),
      { courseId: 'os', category: 'pdf-materials' },
    );
    expect(mapped?.url).toBe('https://drive.google.com/file/d/FILE/view');
  });

  it('drops resources whose links are not http(s)', () => {
    const mapped = mapStoredResourceToFinalPrep(
      storedFile({
        url: 'javascript:alert(1)',
        previewURL: 'javascript:alert(1)',
      }),
      { courseId: 'os', category: 'additional-resources' },
    );
    expect(mapped).toBeNull();
  });

  it('drops a blank description rather than storing whitespace', () => {
    const mapped = mapStoredResourceToFinalPrep(
      storedFile({ description: '   ' }),
      { courseId: 'os', category: 'pdf-materials' },
    );
    expect(mapped?.description).toBeUndefined();
  });
});

describe('fetchFinalPrepResources', () => {
  it('loads exactly the five section collections for one course', async () => {
    const reader = createReader({
      'os:important-questions': [
        storedFile({ id: 'q1', name: 'Questions' }),
      ],
      'os:paper-scheme': [storedFile({ id: 'p1', name: 'Scheme' })],
    });

    const resources = await fetchFinalPrepResources(reader, { courseId: 'os' });

    expect(reader.listResources).toHaveBeenCalledTimes(5);
    for (const category of FINAL_PREP_CATEGORIES) {
      expect(reader.listResources).toHaveBeenCalledWith('os', category.id);
    }
    expect(resources).toHaveLength(2);
    expect(resources.map((r) => r.category).sort()).toEqual(
      ['important-questions', 'paper-scheme'].sort(),
    );
    // Query context overrides the legacy document defaults.
    expect(resources.every((r) => r.courseId === 'os')).toBe(true);
  });

  it('returns an empty list for an unknown course without querying', async () => {
    const reader = createReader();
    const resources = await fetchFinalPrepResources(reader, {
      courseId: 'not-a-course',
    });
    expect(resources).toEqual([]);
    expect(reader.listResources).not.toHaveBeenCalled();
  });

  it('fans out across all six academic courses for the landing page', async () => {
    const reader = createReader();
    await fetchFinalPrepResources(reader);
    // 6 canonical courses × 5 Final Prep sections.
    expect(reader.listResources).toHaveBeenCalledTimes(30);
  });

  it('propagates a repository error so the UI can show a retry state', async () => {
    const failing: FinalPrepReader = {
      listResources: vi.fn(async () => ({
        data: null,
        error: { code: 'firestore-read-failed', message: 'permission denied' },
      })),
    };
    await expect(
      fetchFinalPrepResources(failing, { courseId: 'os' }),
    ).rejects.toThrow('permission denied');
  });
});

describe('useFinalPrepResources', () => {
  it('starts loading, then exposes mapped resources and reloads', async () => {
    const reader = createReader({
      'web:important-questions': [storedFile({ id: 'w1' })],
    });

    const { result } = renderHook(() =>
      useFinalPrepResources({ courseId: 'web', reader }),
    );

    expect(result.current.status).toBe('loading');
    expect(result.current.resources).toEqual([]);

    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.resources).toHaveLength(1);
    expect(result.current.resources[0].courseId).toBe('web');

    const callsAfterLoad = (reader.listResources as ReturnType<typeof vi.fn>).mock
      .calls.length;
    result.current.reload();
    await waitFor(() =>
      expect((reader.listResources as ReturnType<typeof vi.fn>).mock.calls.length)
        .toBeGreaterThan(callsAfterLoad),
    );
  });

  it('surfaces errors with a retry action path', async () => {
    const failing: FinalPrepReader = {
      listResources: vi.fn(async () => ({
        data: null,
        error: { code: 'x', message: 'boom' },
      })),
    };
    const { result } = renderHook(() =>
      useFinalPrepResources({ courseId: 'os', reader: failing }),
    );
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('boom');
    expect(result.current.resources).toEqual([]);
    expect(typeof result.current.reload).toBe('function');
  });
});
