'use strict';

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type {
  AuthContextValue,
  Event,
  RepositoryResult,
  ResourceFile,
} from '@/types';
import {
  repositoryFailure,
  repositorySuccess,
} from '@/types';
import { AdminPage, AdminRoute } from '@/features/admin';
import type {
  AdminEventReader,
  AdminEventWriter,
  AdminResourceReader,
  AdminResourceWriter,
} from '@/features/admin';
import type {
  EventCreateInput,
  ResourceCreateInput,
  ResourceMetadataOriginal,
  ResourceMetadataPatch,
} from '@/services/repositories/adminRepository';
import { createCourseReader, makeResource } from './fixtures';

const OWNER_UID = 'dRHxakX2iAWM4w1IqtYPLpCZrwr2';

let authState: AuthContextValue;

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => authState,
}));

function setAuth(overrides: Partial<AuthContextValue> = {}) {
  authState = {
    user: { uid: OWNER_UID, email: 'owner@example.com', emailVerified: true },
    status: 'authenticated',
    isAuthenticated: true,
    isOwner: true,
    error: null,
    signIn: vi.fn(),
    signOut: vi.fn(async () => undefined),
    clearError: vi.fn(),
    ...overrides,
  };
}

function createWriter(
  overrides: Partial<AdminResourceWriter> = {},
): AdminResourceWriter {
  return {
    createResource: vi.fn(
      async (): Promise<RepositoryResult<{ id: string }>> =>
        repositorySuccess({ id: 'created-id' }),
    ),
    updateResourceMetadata: vi.fn(
      async (): Promise<RepositoryResult<null>> => repositorySuccess(null),
    ),
    deleteResource: vi.fn(
      async (): Promise<RepositoryResult<null>> => repositorySuccess(null),
    ),
    ...overrides,
  };
}

function createEventWriter(
  overrides: Partial<AdminEventWriter> = {},
): AdminEventWriter {
  return {
    createEvent: vi.fn(
      async (): Promise<RepositoryResult<{ id: string }>> =>
        repositorySuccess({ id: 'created-event' }),
    ),
    deleteEvent: vi.fn(
      async (): Promise<RepositoryResult<null>> => repositorySuccess(null),
    ),
    ...overrides,
  };
}

function createEventReader(events: Event[] = []): AdminEventReader {
  return {
    listEventsForCourse: vi.fn(async () => repositorySuccess(events)),
  };
}

function renderPage(
  reader: AdminResourceReader,
  writer: AdminResourceWriter = createWriter(),
  eventReader: AdminEventReader = createEventReader(),
  eventWriter: AdminEventWriter = createEventWriter(),
) {
  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <AdminPage
        reader={reader}
        writer={writer}
        eventReader={eventReader}
        eventWriter={eventWriter}
      />
    </MemoryRouter>,
  );
}

const lecture = makeResource('lec-1', 'stats', 'lectures', {
  name: 'Lecture 01',
  description: 'Introduction',
  type: 'pdf',
  url: 'https://drive.google.com/file/d/EXISTING/view',
  previewURL: 'https://drive.google.com/file/d/EXISTING/view',
  downloadURL: 'https://drive.google.com/uc?export=download&id=EXISTING',
  date: 'Nov 1, 2026',
});

beforeEach(() => {
  setAuth();
  vi.clearAllMocks();
});

describe('AdminPage authorization states (AdminRoute)', () => {
  function renderRoute() {
    return render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminRoute />} />
          <Route path="/login" element={<div>Login screen</div>} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it('shows a neutral loading state before auth resolves', () => {
    setAuth({ status: 'loading', isOwner: false, isAuthenticated: false, user: null });
    renderRoute();
    expect(screen.getByText('Signing in…')).toBeInTheDocument();
    expect(screen.queryByText('Resource Management')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated visitors to login without exposing admin UI', () => {
    setAuth({
      status: 'unauthenticated',
      isOwner: false,
      isAuthenticated: false,
      user: null,
    });
    renderRoute();
    expect(screen.getByText('Login screen')).toBeInTheDocument();
    expect(screen.queryByText('Resource Management')).not.toBeInTheDocument();
  });

  it('denies an authenticated non-owner account', () => {
    setAuth({
      user: { uid: 'someone-else', email: 'student@example.com', emailVerified: true },
      isOwner: false,
    });
    renderRoute();
    expect(screen.getByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(screen.queryByText('Resource Management')).not.toBeInTheDocument();
    expect(screen.queryByText('Add resource')).not.toBeInTheDocument();
  });

  it('surfaces an auth error and never renders protected content', () => {
    setAuth({
      status: 'error',
      isOwner: false,
      isAuthenticated: false,
      user: null,
      error: { code: 'auth/unavailable', message: 'Authentication unavailable.' },
    });
    renderRoute();
    expect(screen.getByText('Authentication unavailable.')).toBeInTheDocument();
    expect(screen.queryByText('Resource Management')).not.toBeInTheDocument();
  });

  it('renders the owner page for the verified owner UID', () => {
    renderRoute();
    expect(
      screen.getByRole('heading', { name: 'Resource Management' }),
    ).toBeInTheDocument();
  });
});

describe('AdminPage resource list', () => {
  it('loads resources for the selected course and category', async () => {
    const reader = createCourseReader([lecture]);
    renderPage(reader);

    expect(await screen.findByText('Lecture 01')).toBeInTheDocument();
    expect(reader.listResources).toHaveBeenCalledWith('stats', 'lectures');
    expect(screen.getByText('1 resource')).toBeInTheDocument();
  });

  it('renders an empty state when the section has no resources', async () => {
    renderPage(createCourseReader([]));
    expect(
      await screen.findByText('No resources in Lecture Slides'),
    ).toBeInTheDocument();
  });

  it('renders a retryable error state when the read fails', async () => {
    const reader = createCourseReader([], ['stats:lectures']);
    renderPage(reader);

    expect(
      await screen.findByText('Resources could not be loaded'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
  });

  it('renders only safe http(s) stored links in the Open action', async () => {
    const unsafe = makeResource('lec-2', 'stats', 'lectures', {
      name: 'Unsafe link',
      type: 'link',
      url: 'javascript:alert(1)',
      previewURL: 'javascript:alert(1)',
      downloadURL: 'data:text/html,hi',
    });
    renderPage(createCourseReader([lecture, unsafe]));

    expect(await screen.findByText('Unsafe link')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Open Lecture 01 online/i }),
    ).toHaveAttribute('href', lecture.previewURL);
    expect(
      screen.queryByRole('link', { name: /Open Unsafe link online/i }),
    ).not.toBeInTheDocument();
  });
});

describe('AdminPage resource creation', () => {
  it('validates the form and never persists before confirmation', async () => {
    const reader = createCourseReader([]);
    const writer = createWriter();
    renderPage(reader, writer);

    await screen.findByText('No resources in Lecture Slides');
    fireEvent.click(screen.getAllByRole('button', { name: /Add resource/i })[0]);

    fireEvent.click(screen.getByRole('button', { name: /Save resource/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please enter a resource title.',
    );
    expect(writer.createResource).not.toHaveBeenCalled();
  });

  it('rejects an invalid link without persisting', async () => {
    const writer = createWriter();
    renderPage(createCourseReader([]), writer);

    await screen.findByText('No resources in Lecture Slides');
    fireEvent.click(screen.getAllByRole('button', { name: /Add resource/i })[0]);

    fireEvent.change(screen.getByLabelText('Resource title *'), {
      target: { value: 'Unsafe' },
    });
    fireEvent.change(screen.getByLabelText('Document / share link *'), {
      target: { value: 'javascript:alert(1)' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save resource/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'not a valid http:// or https:// URL',
    );
    expect(writer.createResource).not.toHaveBeenCalled();
  });

  it('creates a resource through the confirmed upload path with normalized links', async () => {
    const reader = createCourseReader([]);
    const writer = createWriter();
    renderPage(reader, writer);

    await screen.findByText('No resources in Lecture Slides');
    fireEvent.click(screen.getAllByRole('button', { name: /Add resource/i })[0]);

    fireEvent.change(screen.getByLabelText('Resource title *'), {
      target: { value: 'Lecture 02' },
    });
    fireEvent.change(screen.getByLabelText('Document / share link *'), {
      target: { value: 'https://drive.google.com/file/d/NEWFILE/view?usp=sharing' },
    });
    fireEvent.change(screen.getByLabelText('Description / notes (optional)'), {
      target: { value: 'Hazards' },
    });

    expect(writer.createResource).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Save resource/i }));

    await waitFor(() => expect(writer.createResource).toHaveBeenCalledTimes(1));
    expect(writer.createResource).toHaveBeenCalledWith(
      'stats',
      'lectures',
      expect.objectContaining({
        name: 'Lecture 02',
        url: 'https://drive.google.com/file/d/NEWFILE/view?usp=sharing',
        previewURL:
          'https://drive.google.com/file/d/NEWFILE/view?usp=sharing',
        downloadURL:
          'https://drive.google.com/uc?export=download&id=NEWFILE',
        description: 'Hazards',
        type: 'ppt',
      }),
    );
    expect(await screen.findByText(/Resource added successfully/)).toBeInTheDocument();
  });

  it('blocks a duplicate link in the same course/category', async () => {
    const reader = createCourseReader([lecture]);
    const writer = createWriter();
    renderPage(reader, writer);

    await screen.findByText('Lecture 01');
    fireEvent.click(screen.getByRole('button', { name: /Add resource/i }));

    fireEvent.change(screen.getByLabelText('Resource title *'), {
      target: { value: 'Copy of lecture' },
    });
    fireEvent.change(screen.getByLabelText('Document / share link *'), {
      target: { value: 'https://drive.google.com/file/d/EXISTING/view?usp=copy' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save resource/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'already in this section',
    );
    expect(writer.createResource).not.toHaveBeenCalled();
  });

  it('ignores repeated submissions while a save is in flight', async () => {
    let resolveCreate: (value: RepositoryResult<{ id: string }>) => void = () => {};
    const pending = new Promise<RepositoryResult<{ id: string }>>((resolve) => {
      resolveCreate = resolve;
    });
    const writer = createWriter({
      createResource: vi.fn(() => pending),
    });
    renderPage(createCourseReader([]), writer);

    await screen.findByText('No resources in Lecture Slides');
    fireEvent.click(screen.getAllByRole('button', { name: /Add resource/i })[0]);

    fireEvent.change(screen.getByLabelText('Resource title *'), {
      target: { value: 'Async lecture' },
    });
    fireEvent.change(screen.getByLabelText('Document / share link *'), {
      target: { value: 'https://example.com/async.pdf' },
    });

    const submit = screen.getByRole('button', { name: /Save resource/i });
    fireEvent.click(submit);
    fireEvent.click(submit);
    fireEvent.click(submit);

    await waitFor(() => expect(writer.createResource).toHaveBeenCalledTimes(1));
    resolveCreate(repositorySuccess({ id: 'x' }));
    await screen.findByText(/Resource added successfully/);
  });

  it('surfaces repository failures from the create path', async () => {
    const writer = createWriter({
      createResource: vi.fn(async () =>
        repositoryFailure('resource-create-failed', 'permission-denied'),
      ),
    });
    renderPage(createCourseReader([]), writer);

    await screen.findByText('No resources in Lecture Slides');
    fireEvent.click(screen.getAllByRole('button', { name: /Add resource/i })[0]);
    fireEvent.change(screen.getByLabelText('Resource title *'), {
      target: { value: 'Denied' },
    });
    fireEvent.change(screen.getByLabelText('Document / share link *'), {
      target: { value: 'https://example.com/denied.pdf' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save resource/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('permission-denied');
  });
});

describe('AdminPage metadata editing', () => {
  it('saves name, description and type with the original stale snapshot', async () => {
    const writer = createWriter();
    renderPage(createCourseReader([lecture]), writer);

    await screen.findByText('Lecture 01');
    fireEvent.click(screen.getByRole('button', { name: /Edit Lecture 01/ }));

    fireEvent.change(screen.getByLabelText('Resource title *'), {
      target: { value: 'Lecture 01 (revised)' },
    });
    fireEvent.change(screen.getByLabelText('Description / notes (optional)'), {
      target: { value: 'Updated notes' },
    });
    fireEvent.change(screen.getByLabelText('Resource format *'), {
      target: { value: 'ppt' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save metadata/i }));

    await waitFor(() =>
      expect(writer.updateResourceMetadata).toHaveBeenCalledTimes(1),
    );
    expect(writer.updateResourceMetadata).toHaveBeenCalledWith(
      'stats',
      'lectures',
      'lec-1',
      {
        name: 'Lecture 01 (revised)',
        description: 'Updated notes',
        type: 'ppt',
      } satisfies ResourceMetadataPatch,
      {
        name: 'Lecture 01',
        description: 'Introduction',
        type: 'pdf',
        url: lecture.url,
        previewURL: lecture.previewURL,
        downloadURL: lecture.downloadURL,
        date: 'Nov 1, 2026',
      } satisfies ResourceMetadataOriginal,
    );
    expect(await screen.findByText('Metadata saved successfully.')).toBeInTheDocument();
  });

  it('rejects an empty title before persistence', async () => {
    const writer = createWriter();
    renderPage(createCourseReader([lecture]), writer);

    await screen.findByText('Lecture 01');
    fireEvent.click(screen.getByRole('button', { name: /Edit Lecture 01/ }));
    fireEvent.change(screen.getByLabelText('Resource title *'), {
      target: { value: '   ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save metadata/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid title.');
    expect(writer.updateResourceMetadata).not.toHaveBeenCalled();
  });

  it('shows the stale-conflict message and keeps the dialog open', async () => {
    const writer = createWriter({
      updateResourceMetadata: vi.fn(async () =>
        repositoryFailure(
          'resource-stale',
          'Resource changed since you loaded it. Reload and try again.',
        ),
      ),
    });
    renderPage(createCourseReader([lecture]), writer);

    await screen.findByText('Lecture 01');
    fireEvent.click(screen.getByRole('button', { name: /Edit Lecture 01/ }));
    fireEvent.click(screen.getByRole('button', { name: /Save metadata/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Resource changed since you loaded it',
    );
    expect(
      screen.getByRole('button', { name: /Save metadata/i }),
    ).toBeInTheDocument();
  });
});

describe('AdminPage deletion', () => {
  it('requires confirmation and deletes only after it', async () => {
    const writer = createWriter();
    renderPage(createCourseReader([lecture]), writer);

    await screen.findByText('Lecture 01');
    fireEvent.click(screen.getByRole('button', { name: /Delete Lecture 01/ }));

    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('Firestore metadata only');
    expect(writer.deleteResource).not.toHaveBeenCalled();

    fireEvent.click(
      within(dialog).getByRole('button', { name: /Delete resource/i }),
    );

    await waitFor(() =>
      expect(writer.deleteResource).toHaveBeenCalledWith(
        'stats',
        'lectures',
        'lec-1',
      ),
    );
    expect(await screen.findByText(/Resource deleted successfully/)).toBeInTheDocument();
  });

  it('cancelling the confirmation performs no write', async () => {
    const writer = createWriter();
    renderPage(createCourseReader([lecture]), writer);

    await screen.findByText('Lecture 01');
    fireEvent.click(screen.getByRole('button', { name: /Delete Lecture 01/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(writer.deleteResource).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('ignores repeated confirmation clicks while deleting', async () => {
    let resolveDelete: (value: RepositoryResult<null>) => void = () => {};
    const pending = new Promise<RepositoryResult<null>>((resolve) => {
      resolveDelete = resolve;
    });
    const writer = createWriter({
      deleteResource: vi.fn(() => pending),
    });
    renderPage(createCourseReader([lecture]), writer);

    await screen.findByText('Lecture 01');
    fireEvent.click(screen.getByRole('button', { name: /Delete Lecture 01/ }));
    const dialog = screen.getByRole('alertdialog');
    const confirm = within(dialog).getByRole('button', {
      name: /Delete resource/i,
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    await waitFor(() => expect(writer.deleteResource).toHaveBeenCalledTimes(1));
    resolveDelete(repositorySuccess(null));
    await screen.findByText(/Resource deleted successfully/);
  });

  it('surfaces deletion failures and keeps the confirmation open', async () => {
    const writer = createWriter({
      deleteResource: vi.fn(async () =>
        repositoryFailure('resource-delete-failed', 'permission-denied'),
      ),
    });
    renderPage(createCourseReader([lecture]), writer);

    await screen.findByText('Lecture 01');
    fireEvent.click(screen.getByRole('button', { name: /Delete Lecture 01/ }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: /Delete resource/i,
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('permission-denied');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});

describe('AdminPage dialogs', () => {
  it('closes the add dialog with Escape and returns focus to the trigger', async () => {
    renderPage(createCourseReader([]));
    await screen.findByText('No resources in Lecture Slides');

    const addButton = screen.getAllByRole('button', { name: /Add resource/i })[0];
    addButton.focus();
    fireEvent.click(addButton);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(addButton).toHaveFocus());
  });
});

describe('AdminPage calendar events', () => {
  const quiz: Event = {
    id: 'evt-1',
    title: 'Quiz 02',
    date: '2026-11-20',
    time: '10:30',
    type: 'quiz',
    courseId: 'stats',
    groups: ['Group A'],
    description: 'Chapters 3-4',
  };

  it('loads and displays events for the selected course', async () => {
    const eventReader = createEventReader([quiz]);
    renderPage(createCourseReader([]), createWriter(), eventReader);

    expect(await screen.findByText('Quiz 02')).toBeInTheDocument();
    expect(eventReader.listEventsForCourse).toHaveBeenCalledWith('stats');
    expect(screen.getByText('1 event')).toBeInTheDocument();
  });

  it('validates the event form and never persists before it is complete', async () => {
    const eventWriter = createEventWriter();
    renderPage(
      createCourseReader([]),
      createWriter(),
      createEventReader([]),
      eventWriter,
    );

    await screen.findByText('No events scheduled');
    fireEvent.click(screen.getByRole('button', { name: /Add event/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please fill in the title and date.',
    );
    expect(eventWriter.createEvent).not.toHaveBeenCalled();
  });

  it('creates an event with the legacy payload and refreshes the list', async () => {
    const eventWriter = createEventWriter();
    renderPage(
      createCourseReader([]),
      createWriter(),
      createEventReader([]),
      eventWriter,
    );

    await screen.findByText('No events scheduled');
    fireEvent.click(screen.getByRole('button', { name: /Add event/i }));

    fireEvent.change(screen.getByLabelText('Event title *'), {
      target: { value: 'Quiz 02' },
    });
    fireEvent.change(screen.getByLabelText('Date *'), {
      target: { value: '2026-11-20' },
    });
    fireEvent.change(screen.getByLabelText('Time'), {
      target: { value: '10:30' },
    });
    fireEvent.change(screen.getByLabelText('Event type *'), {
      target: { value: 'exam' },
    });
    fireEvent.change(screen.getByLabelText('Description (optional)'), {
      target: { value: 'Chapters 3-4' },
    });
    fireEvent.change(
      screen.getByLabelText('Groups / names (comma separated)'),
      { target: { value: 'Group A, Group B' } },
    );

    expect(eventWriter.createEvent).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Save event/i }));

    await waitFor(() =>
      expect(eventWriter.createEvent).toHaveBeenCalledTimes(1),
    );
    expect(eventWriter.createEvent).toHaveBeenCalledWith({
      title: 'Quiz 02',
      date: '2026-11-20',
      time: '10:30',
      type: 'exam',
      courseId: 'stats',
      description: 'Chapters 3-4',
      groups: ['Group A', 'Group B'],
    } satisfies EventCreateInput);
    expect(
      await screen.findByText(/Event added successfully/),
    ).toBeInTheDocument();
  });

  it('requires confirmation before deleting an event', async () => {
    const eventWriter = createEventWriter();
    renderPage(
      createCourseReader([]),
      createWriter(),
      createEventReader([quiz]),
      eventWriter,
    );

    await screen.findByText('Quiz 02');
    fireEvent.click(
      screen.getByRole('button', { name: /Delete event Quiz 02/i }),
    );

    const dialog = screen.getByRole('alertdialog');
    expect(eventWriter.deleteEvent).not.toHaveBeenCalled();

    fireEvent.click(
      within(dialog).getByRole('button', { name: /Delete event/i }),
    );

    await waitFor(() =>
      expect(eventWriter.deleteEvent).toHaveBeenCalledWith('evt-1'),
    );
    expect(
      await screen.findByText(/Event deleted successfully/),
    ).toBeInTheDocument();
  });

  it('surfaces event load failures with a retry action', async () => {
    const eventReader: AdminEventReader = {
      listEventsForCourse: vi.fn(async () =>
        repositoryFailure('firestore-read-failed', 'unavailable'),
      ),
    };
    renderPage(
      createCourseReader([]),
      createWriter(),
      eventReader,
      createEventWriter(),
    );

    expect(
      await screen.findByText('Events could not be loaded'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
  });
});

describe('AdminPage Final Prep destination', () => {
  const fpQuestion: ResourceFile = {
    ...makeResource('fp-1', 'stats', 'lectures', {
      name: 'Stats Final Question Bank',
      description: 'Unit-wise questions',
      type: 'pdf',
      url: 'https://drive.google.com/file/d/FP1/view',
      previewURL: 'https://drive.google.com/file/d/FP1/view?usp=sharing',
      downloadURL: 'https://drive.google.com/uc?export=download&id=FP1',
      date: 'Jan 2, 2027',
    }),
    // Final Prep documents live in a disjoint subcollection; the shared
    // ResourceFile type keeps the legacy category union, so cast the id.
    category: 'important-questions' as unknown as ResourceFile['category'],
  };

  async function switchToFinalPrep() {
    fireEvent.change(screen.getByLabelText('Destination'), {
      target: { value: 'final-prep' },
    });
    await waitFor(() =>
      expect(screen.getByLabelText('Category')).toHaveValue(
        'important-questions',
      ),
    );
  }

  it('browses Final Prep sections, identifies entries and loads the FP path', async () => {
    const reader = createCourseReader([fpQuestion]);
    renderPage(reader);

    await screen.findByText('No resources in Lecture Slides');
    await switchToFinalPrep();

    expect(await screen.findByText('Stats Final Question Bank')).toBeInTheDocument();
    expect(reader.listResources).toHaveBeenCalledWith(
      'stats',
      'important-questions',
    );
    // Panel badge and per-row pill identify the destination.
    expect(screen.getAllByText(/Final Prep/).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Final Prep · Important Questions/),
    ).toBeInTheDocument();

    // Switching the section reloads that Final Prep subcollection.
    fireEvent.change(screen.getByLabelText('Category'), {
      target: { value: 'paper-scheme' },
    });
    await waitFor(() =>
      expect(reader.listResources).toHaveBeenCalledWith('stats', 'paper-scheme'),
    );
    expect(
      await screen.findByText('No resources in Paper Scheme'),
    ).toBeInTheDocument();
  });

  it('creates a Final Prep resource with course/section pickers and additive fields', async () => {
    const reader = createCourseReader([]);
    const writer = createWriter();
    renderPage(reader, writer);

    await screen.findByText('No resources in Lecture Slides');
    fireEvent.click(screen.getAllByRole('button', { name: /Add resource/i })[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // The dialog starts on the regular destination; switch to Final Prep.
    fireEvent.click(screen.getByRole('radio', { name: /^Final Prep/ }));

    const courseSelect = screen.getByLabelText('Final Prep course *');
    const sectionSelect = screen.getByLabelText('Final Prep section *');
    fireEvent.change(courseSelect, { target: { value: 'web' } });
    fireEvent.change(sectionSelect, { target: { value: 'paper-scheme' } });

    fireEvent.change(screen.getByLabelText('Resource title *'), {
      target: { value: 'Web Engineering Paper Scheme 2027' },
    });
    fireEvent.change(screen.getByLabelText('Document / share link *'), {
      target: { value: 'https://drive.google.com/file/d/FP2/view' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Save resource/i }));

    await waitFor(() => expect(writer.createResource).toHaveBeenCalledTimes(1));
    // Duplicate check is scoped to the chosen FP course/section.
    expect(reader.listResources).toHaveBeenCalledWith('web', 'paper-scheme');
    expect(writer.createResource).toHaveBeenCalledWith(
      'web',
      'paper-scheme',
      expect.objectContaining({
        name: 'Web Engineering Paper Scheme 2027',
        url: 'https://drive.google.com/file/d/FP2/view',
        destination: 'final-prep',
        category: 'paper-scheme',
      }),
    );
    expect(
      await screen.findByText(/Resource added successfully/),
    ).toBeInTheDocument();

    // The toolbar follows the dialog's chosen destination/course/section.
    expect(screen.getByLabelText('Destination')).toHaveValue('final-prep');
    expect(screen.getByLabelText('Category')).toHaveValue('paper-scheme');
  });

  it('edits and deletes Final Prep entries through the same conventions', async () => {
    const reader = createCourseReader([fpQuestion]);
    const writer = createWriter();
    renderPage(reader, writer);

    await screen.findByText('No resources in Lecture Slides');
    await switchToFinalPrep();
    expect(await screen.findByText('Stats Final Question Bank')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Edit Stats Final Question Bank/ }),
    );
    fireEvent.change(screen.getByLabelText('Resource title *'), {
      target: { value: 'Stats Final Bank (updated)' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save metadata/i }));
    await waitFor(() =>
      expect(writer.updateResourceMetadata).toHaveBeenCalledWith(
        'stats',
        'important-questions',
        'fp-1',
        expect.objectContaining({ name: 'Stats Final Bank (updated)' }),
        expect.anything(),
      ),
    );
    expect(await screen.findByText('Metadata saved successfully.')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Delete Stats Final Question Bank/ }),
    );
    const dialog = screen.getByRole('alertdialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Delete resource/i }),
    );
    await waitFor(() =>
      expect(writer.deleteResource).toHaveBeenCalledWith(
        'stats',
        'important-questions',
        'fp-1',
      ),
    );
  });

  it('keeps the regular destination form free of Final Prep pickers', async () => {
    renderPage(createCourseReader([]));
    await screen.findByText('No resources in Lecture Slides');
    fireEvent.click(screen.getAllByRole('button', { name: /Add resource/i })[0]);

    expect(screen.getByRole('radio', { name: /Regular Course Resources/ })).toBeChecked();
    expect(screen.queryByLabelText('Final Prep course *')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Final Prep section *')).not.toBeInTheDocument();
  });
});

// Type-only guard: the reader types are structurally compatible with the
// shared fixtures used above.
const _reader: AdminResourceReader = createCourseReader([]);
const _file: ResourceFile = lecture;
const _input: ResourceCreateInput = {
  name: 'x',
  url: 'https://example.com',
  previewURL: 'https://example.com',
  downloadURL: 'https://example.com',
  type: 'link',
  description: '',
  date: 'Nov 12, 2026',
};
void _reader;
void _file;
void _input;
