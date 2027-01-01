import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { COURSES } from '@/features/courses/courseData';
import { FinalPrepPage } from '@/features/final-prep/FinalPrepPage';
import { FinalPrepCoursePage } from '@/features/final-prep/FinalPrepCoursePage';
import { FinalPrepResourceRow } from '@/features/final-prep/FinalPrepResourceRow';
import {
  FINAL_PREP_CATEGORIES,
  FINAL_PREP_EMPTY_COURSE_MESSAGE,
  FINAL_PREP_EMPTY_SECTION_MESSAGE,
  type FinalPrepResource,
} from '@/features/final-prep/finalPrepData';

const POPULATED_RESOURCES: readonly FinalPrepResource[] = [
  {
    id: 'os-iq-2',
    courseId: 'os',
    category: 'important-questions',
    title: 'OS Final Question Bank',
    description: 'Short and long questions for the final paper.',
    url: 'https://drive.google.com/file/d/fp-os-questions/view',
    fileType: 'pdf',
    order: 2,
  },
  {
    id: 'os-iq-1',
    courseId: 'os',
    category: 'important-questions',
    title: 'OS Rapid Revision Questions',
    url: 'https://example.edu/os/revision.pdf',
    order: 1,
  },
  {
    id: 'os-roadmap',
    courseId: 'os',
    category: 'preparation-roadmap',
    title: 'Seven Day OS Roadmap',
    url: 'https://drive.google.com/file/d/fp-os-roadmap/view',
    fileType: 'doc',
  },
  {
    id: 'os-unsafe',
    courseId: 'os',
    category: 'additional-resources',
    title: 'Unsafe Link Must Never Render',
    url: 'javascript:alert(1)',
  },
];

function renderLanding(resources?: readonly FinalPrepResource[]) {
  return render(
    <MemoryRouter initialEntries={['/final-prep']}>
      <Routes>
        <Route
          path="/final-prep"
          element={<FinalPrepPage resources={resources} />}
        />
        <Route
          path="/final-prep/:courseId"
          element={<FinalPrepCoursePage resources={resources} />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

function renderCourse(
  courseId: string,
  resources?: readonly FinalPrepResource[],
) {
  return render(
    <MemoryRouter initialEntries={[`/final-prep/${courseId}`]}>
      <Routes>
        <Route
          path="/final-prep"
          element={<FinalPrepPage resources={resources} />}
        />
        <Route
          path="/final-prep/:courseId"
          element={<FinalPrepCoursePage resources={resources} />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

function setMatchMedia(reducedMotion: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches:
        query === '(prefers-reduced-motion: reduce)' ? reducedMotion : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

const originalScrollIntoView = Element.prototype.scrollIntoView;

afterEach(() => {
  if (originalScrollIntoView) {
    Element.prototype.scrollIntoView = originalScrollIntoView;
  } else {
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  }
  Reflect.deleteProperty(window, 'matchMedia');
  vi.restoreAllMocks();
});

describe('FinalPrepPage landing', () => {
  it('renders the final preparation masthead and supporting copy', () => {
    renderLanding();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Final Preparation' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Everything you need. Nothing you don\'t.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Final Preparation' }),
    ).toBeInTheDocument();

    const overview = screen.getByLabelText('Final Prep overview');
    const values = Array.from(overview.querySelectorAll('dd')).map(
      (node) => node.textContent,
    );
    expect(values).toEqual([
      String(COURSES.length).padStart(2, '0'),
      '05',
      '00',
    ]);
  });

  it('lists every canonical academic course exactly once and excludes labs', () => {
    const { container } = renderLanding();

    const cards = Array.from(
      container.querySelectorAll<HTMLAnchorElement>('.fp-course-card'),
    );
    expect(cards).toHaveLength(COURSES.length);
    const cardIds = cards.map((card) => card.dataset.courseId);
    expect(cardIds).toEqual(COURSES.map((course) => course.id));
    expect(new Set(cardIds).size).toBe(COURSES.length);

    for (const course of COURSES) {
      const card = screen.getByRole('link', {
        name: new RegExp(
          `Open Final Prep dossier for ${course.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, ${course.code}`,
        ),
      });
      expect(card).toHaveAttribute('href', `/final-prep/${course.id}`);
      expect(card).toHaveAttribute('data-course-id', course.id);
      expect(within(card).getByText(course.code)).toBeInTheDocument();
      expect(within(card).getByText(course.name)).toBeInTheDocument();
      expect(within(card).getByText(course.description)).toBeInTheDocument();
      expect(within(card).getByText('Being organized')).toBeInTheDocument();
      expect(card.querySelector('.fp-course-icon i')).toHaveClass(
        ...course.icon.split(' '),
      );
    }

    // Labs are not a separate Final Prep destination or card.
    expect(screen.queryByText(/Lab Sections/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/The Laboratory/i)).not.toBeInTheDocument();
    expect(
      container.querySelectorAll(
        'a[href*="/labs"], a[href*="mode=lab"], a[href^="/final-prep/"]:not([data-course-id])',
      ),
    ).toHaveLength(0);
    expect(container.querySelectorAll('a[target="_blank"]')).toHaveLength(0);
  });

  it('describes the five sections without mixing in ordinary course resources', () => {
    renderLanding();

    expect(
      screen.getByRole('heading', { name: 'Inside every dossier' }),
    ).toBeInTheDocument();
    const register = document.querySelector('.fp-category-register');
    expect(register).not.toBeNull();
    expect(register?.querySelectorAll('li')).toHaveLength(5);

    for (const category of FINAL_PREP_CATEGORIES) {
      expect(
        screen.getByText(category.title, { selector: '.fp-register-title' }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(category.description, {
          selector: '.fp-register-desc',
        }),
      ).toBeInTheDocument();
    }

    expect(
      screen.getByText(/only lists material the course owner adds here/i),
    ).toBeInTheDocument();
  });

  it('shows real material counts only for courses with configured resources', () => {
    const { container } = renderLanding(POPULATED_RESOURCES);

    const osCard = container.querySelector<HTMLAnchorElement>(
      '.fp-course-card[data-course-id="os"]',
    );
    expect(osCard).not.toBeNull();
    if (osCard) {
      expect(within(osCard).getByText('03 materials filed')).toBeInTheDocument();
      expect(
        osCard.querySelector('.fp-course-status'),
      ).toHaveAttribute('data-has-resources', 'true');
    }

    const otherCards = Array.from(
      container.querySelectorAll<HTMLAnchorElement>('.fp-course-card'),
    ).filter((card) => card.dataset.courseId !== 'os');
    expect(otherCards).toHaveLength(COURSES.length - 1);
    for (const card of otherCards) {
      expect(within(card).getByText('Being organized')).toBeInTheDocument();
    }

    const overview = screen.getByLabelText('Final Prep overview');
    const values = Array.from(overview.querySelectorAll('dd')).map(
      (node) => node.textContent,
    );
    expect(values[2]).toBe('03');
    // Landing never renders or fetches external material itself.
    expect(container.querySelectorAll('a[target="_blank"]')).toHaveLength(0);
  });

  it('navigates to a course dossier and back through the router', () => {
    renderLanding();

    fireEvent.click(
      screen.getByRole('link', {
        name: /Open Final Prep dossier for Operating Systems, CS 321/,
      }),
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Operating Systems' }),
    ).toBeInTheDocument();
    expect(screen.getByText(FINAL_PREP_EMPTY_COURSE_MESSAGE)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /All Final Prep courses/ }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Final Preparation' }),
    ).toBeInTheDocument();
  });
});

describe('FinalPrepCoursePage dossier', () => {
  it('renders an honest five-section empty dossier for every canonical course', () => {
    for (const course of COURSES) {
      const { container, unmount } = renderCourse(course.id);

      expect(
        screen.getByRole('heading', { level: 1, name: course.name }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(FINAL_PREP_EMPTY_COURSE_MESSAGE),
      ).toBeInTheDocument();
      expect(screen.getAllByText(FINAL_PREP_EMPTY_SECTION_MESSAGE)).toHaveLength(
        5,
      );
      expect(
        screen.getByRole('link', { name: /All Final Prep courses/ }),
      ).toHaveAttribute('href', '/final-prep');

      const overview = screen.getByLabelText(`${course.name} overview`);
      const values = Array.from(overview.querySelectorAll('dd')).map(
        (node) => node.textContent,
      );
      expect(values).toEqual([course.code, '05', '00']);

      const categories = Array.from(
        container.querySelectorAll<HTMLElement>('.fp-category'),
      );
      expect(categories).toHaveLength(5);
      expect(categories.map((section) => section.dataset.categoryId)).toEqual(
        FINAL_PREP_CATEGORIES.map((category) => category.id),
      );

      categories.forEach((section, index) => {
        const category = FINAL_PREP_CATEGORIES[index];
        expect(section.id).toBe(`final-prep-${category.id}`);
        expect(
          within(section).getByRole('heading', {
            level: 2,
            name: category.title,
          }),
        ).toBeInTheDocument();
        expect(
          within(section).getByText(FINAL_PREP_EMPTY_SECTION_MESSAGE),
        ).toBeInTheDocument();
        expect(
          within(section).queryByRole('link'),
        ).not.toBeInTheDocument();
      });

      // No broken, empty, placeholder or external links on an empty dossier.
      expect(container.querySelectorAll('a[target="_blank"]')).toHaveLength(0);
      expect(container.querySelectorAll('iframe, embed, object, video')).toHaveLength(0);
      const links = screen.getAllByRole('link');
      expect(links).toHaveLength(1);
      expect(links[0]).toHaveAttribute('href', '/final-prep');

      unmount();
    }
  });

  it('renders only explicitly configured resources in their own categories', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { container } = renderCourse('os', POPULATED_RESOURCES);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Operating Systems' }),
    ).toBeInTheDocument();
    // The course has materials, so the course-wide empty notice is hidden.
    expect(
      screen.queryByText(FINAL_PREP_EMPTY_COURSE_MESSAGE),
    ).not.toBeInTheDocument();

    const overview = screen.getByLabelText('Operating Systems overview');
    const values = Array.from(overview.querySelectorAll('dd')).map(
      (node) => node.textContent,
    );
    expect(values).toEqual(['CS 321', '05', '03']);

    const sectionFor = (id: string) => {
      const section = container.querySelector<HTMLElement>(
        `.fp-category[data-category-id="${id}"]`,
      );
      if (!section) throw new Error(`Missing section ${id}`);
      return section;
    };

    const questions = sectionFor('important-questions');
    const questionLinks = within(questions).getAllByRole('link');
    expect(questionLinks).toHaveLength(2);
    // `order` wins over config order: revision (1) appears before question bank (2).
    expect(questionLinks[0]).toHaveTextContent('OS Rapid Revision Questions');
    expect(questionLinks[1]).toHaveTextContent('OS Final Question Bank');

    const [revision, questionBank] = questionLinks;
    expect(revision).toHaveAttribute(
      'href',
      'https://example.edu/os/revision.pdf',
    );
    expect(revision).toHaveAttribute('target', '_blank');
    expect(revision).toHaveAttribute('rel', 'noopener noreferrer');
    expect(revision).toHaveAttribute('data-resource-id', 'os-iq-1');
    expect(revision).toHaveAttribute('data-file-type', 'pdf');
    expect(within(revision).getByText('PDF')).toBeInTheDocument();
    expect(within(revision).getByText('example.edu')).toBeInTheDocument();
    expect(within(revision).getByText('Open external link')).toBeInTheDocument();
    expect(within(revision).getByText('Opens in new tab')).toBeInTheDocument();
    expect(
      revision.querySelector('.fa-arrow-up-right-from-square'),
    ).not.toBeNull();
    expect(revision.querySelector('.fa-file-pdf')).not.toBeNull();

    expect(questionBank).toHaveAttribute(
      'href',
      'https://drive.google.com/file/d/fp-os-questions/view',
    );
    expect(questionBank).toHaveAttribute('target', '_blank');
    expect(questionBank).toHaveAttribute('rel', 'noopener noreferrer');
    expect(questionBank).toHaveAttribute('data-file-type', 'pdf');
    expect(questionBank).toHaveTextContent(
      'Short and long questions for the final paper.',
    );
    expect(within(questionBank).getByText('Google Drive')).toBeInTheDocument();
    expect(
      within(questionBank).getByText('Open in Google Drive'),
    ).toBeInTheDocument();
    expect(within(questionBank).getByText('Opens in new tab')).toBeInTheDocument();

    const roadmap = sectionFor('preparation-roadmap');
    const roadmapLinks = within(roadmap).getAllByRole('link');
    expect(roadmapLinks).toHaveLength(1);
    expect(roadmapLinks[0]).toHaveAttribute('data-resource-id', 'os-roadmap');
    expect(roadmapLinks[0]).toHaveAttribute('data-file-type', 'doc');
    expect(within(roadmapLinks[0]).getByText('Document')).toBeInTheDocument();
    expect(
      roadmapLinks[0].querySelector('.fa-file-word'),
    ).not.toBeNull();

    for (const emptyId of [
      'pdf-materials',
      'paper-scheme',
      'additional-resources',
    ]) {
      const section = sectionFor(emptyId);
      expect(
        within(section).getByText(FINAL_PREP_EMPTY_SECTION_MESSAGE),
      ).toBeInTheDocument();
      expect(within(section).queryByRole('link')).not.toBeInTheDocument();
    }

    // The invalid `javascript:` record is dropped, never rendered.
    expect(
      screen.queryByText('Unsafe Link Must Never Render'),
    ).not.toBeInTheDocument();
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();

    // Every rendered external link is safe and visibly marked.
    const externalLinks = Array.from(
      container.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]'),
    );
    expect(externalLinks).toHaveLength(3);
    for (const link of externalLinks) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\//);
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      expect(within(link).getByText('Opens in new tab')).toBeInTheDocument();
      expect(
        link.querySelector('.fa-arrow-up-right-from-square'),
      ).not.toBeNull();
    }

    // No previews/embeds and no network fetching for configured links.
    expect(container.querySelectorAll('iframe, embed, object, video')).toHaveLength(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('provides keyboard-accessible section jumps that respect reduced motion', () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView =
      scrollSpy as unknown as typeof Element.prototype.scrollIntoView;
    setMatchMedia(false);

    const { container } = renderCourse('os');
    const nav = screen.getByRole('navigation', {
      name: 'Final Prep sections',
    });
    const buttons = within(nav).getAllByRole('button');
    expect(buttons).toHaveLength(5);

    buttons.forEach((button, index) => {
      const category = FINAL_PREP_CATEGORIES[index];
      expect(button).toHaveAttribute('type', 'button');
      expect(button).toHaveAttribute(
        'aria-controls',
        `final-prep-${category.id}`,
      );
      expect(button).toHaveAttribute('aria-label', `Jump to ${category.title}`);
      expect(button.tabIndex).toBe(0);
    });

    buttons[2].focus();
    expect(buttons[2]).toHaveFocus();
    fireEvent.click(buttons[2]);

    expect(scrollSpy).toHaveBeenCalledTimes(1);
    expect(scrollSpy.mock.contexts[0]).toBe(
      container.querySelector('#final-prep-preparation-roadmap'),
    );
    expect(scrollSpy.mock.calls[0][0]).toEqual({
      behavior: 'smooth',
      block: 'start',
    });
    expect(
      screen.getByRole('heading', { level: 2, name: 'Preparation Roadmap' }),
    ).toHaveFocus();

    // Reduced-motion users get an instant jump instead of smooth scrolling.
    setMatchMedia(true);
    fireEvent.click(buttons[4]);
    expect(scrollSpy).toHaveBeenCalledTimes(2);
    expect(scrollSpy.mock.contexts[1]).toBe(
      container.querySelector('#final-prep-additional-resources'),
    );
    expect(scrollSpy.mock.calls[1][0]).toEqual({
      behavior: 'auto',
      block: 'start',
    });
  });

  it('renders a polished not-found state for an unknown course', () => {
    const { container } = renderCourse('not-a-course');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Dossier not found' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('This course is not part of the Final Prep catalogue.'),
    ).toBeInTheDocument();
    expect(screen.getByText('not-a-course')).toBeInTheDocument();

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toHaveAttribute('href', '/final-prep');
    }
    expect(
      screen.getByRole('link', { name: /Browse all Final Prep courses/ }),
    ).toHaveAttribute('href', '/final-prep');
    expect(container.querySelectorAll('.fp-category')).toHaveLength(0);
    expect(container.querySelectorAll('a[target="_blank"]')).toHaveLength(0);

    fireEvent.click(
      screen.getByRole('link', { name: /Browse all Final Prep courses/ }),
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Final Preparation' }),
    ).toBeInTheDocument();
  });
});

describe('FinalPrepResourceRow safety', () => {
  it('renders nothing for a resource with an unsafe URL', () => {
    const { container } = render(
      <FinalPrepResourceRow
        resource={{
          id: 'bad',
          courseId: 'os',
          category: 'important-questions',
          title: 'Unsafe',
          url: 'javascript:alert(1)',
        }}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
