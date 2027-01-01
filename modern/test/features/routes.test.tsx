import { describe, expect, it } from 'vitest';
import {
  LabsRoute,
  CalendarRoute,
  FinalPrepRoute,
  FinalPrepCourseRoute,
  ReadingRoomRoute,
} from '@/features';
import { LabsPage } from '@/features/labs/LabsPage';
import { CalendarPage } from '@/features/calendar/CalendarPage';
import {
  FinalPrepPage,
} from '@/features/final-prep/FinalPrepPage';
import { FinalPrepCoursePage } from '@/features/final-prep/FinalPrepCoursePage';
import { ReadingRoomPage } from '@/features/reading-room/reading-room';
import { legacyHashToRoute } from '@/lib/legacyHash';

describe('CP7 route integration', () => {
  it('wires the Labs and Calendar routes to the migrated pages', () => {
    expect(LabsRoute).toBe(LabsPage);
    expect(CalendarRoute).toBe(CalendarPage);
  });

  it('wires the Final Prep routes to the lazy feature pages', () => {
    expect(FinalPrepRoute).toBe(FinalPrepPage);
    expect(FinalPrepCourseRoute).toBe(FinalPrepCoursePage);
  });

  it('wires the Reading Room route to the migrated viewer', () => {
    expect(ReadingRoomRoute).toBe(ReadingRoomPage);
  });

  it('keeps legacy hash URLs targeting the migrated routes', () => {
    expect(legacyHashToRoute('#labs')).toBe('#/labs');
    expect(legacyHashToRoute('#calendar')).toBe('#/calendar');
    expect(legacyHashToRoute('#final-prep')).toBe('#/final-prep');
    expect(legacyHashToRoute('#final-prep/os')).toBe('#/final-prep/os');
    expect(legacyHashToRoute('#course-os/lab')).toBe(
      '#/courses/os?mode=lab',
    );
    expect(legacyHashToRoute('#course-os/lectures/doc-1')).toBe(
      '#/courses/os/lectures/doc-1',
    );
  });
});
