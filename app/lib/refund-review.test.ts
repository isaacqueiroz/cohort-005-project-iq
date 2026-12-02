import { describe, it, expect } from "vitest";
import {
  REFUND_COMPLETION_LIMIT,
  REFUND_WATCH_LIMIT_SECONDS,
  checkLimits,
  formatDuration,
  progressSinceRequest,
} from "./refund-review";

describe("checkLimits", () => {
  it("reports neither limit for a Student who has barely started", () => {
    const result = checkLimits({
      completedLessons: 3,
      totalLessons: 20,
      secondsWatched: 600,
    });

    expect(result.completionRatio).toBeCloseTo(0.15);
    expect(result.overCompletionLimit).toBe(false);
    expect(result.overWatchLimit).toBe(false);
  });

  it("counts exactly half the lessons as over the completion limit", () => {
    // Refund Eligibility fails at 50%, not above it.
    const result = checkLimits({
      completedLessons: 10,
      totalLessons: 20,
      secondsWatched: 0,
    });

    expect(REFUND_COMPLETION_LIMIT).toBe(0.5);
    expect(result.completionRatio).toBe(0.5);
    expect(result.overCompletionLimit).toBe(true);
  });

  it("does not count just under half the lessons as over", () => {
    const result = checkLimits({
      completedLessons: 9,
      totalLessons: 20,
      secondsWatched: 0,
    });

    expect(result.overCompletionLimit).toBe(false);
  });

  it("counts exactly two hours watched as over the watch limit", () => {
    const result = checkLimits({
      completedLessons: 0,
      totalLessons: 20,
      secondsWatched: 2 * 60 * 60,
    });

    expect(REFUND_WATCH_LIMIT_SECONDS).toBe(7200);
    expect(result.overWatchLimit).toBe(true);
  });

  it("does not count one second under two hours as over", () => {
    const result = checkLimits({
      completedLessons: 0,
      totalLessons: 20,
      secondsWatched: 7199,
    });

    expect(result.overWatchLimit).toBe(false);
  });

  it("gives a ratio of zero for a course with no lessons", () => {
    // A course with no lessons must not divide by zero, and must not count as
    // completed.
    const result = checkLimits({
      completedLessons: 0,
      totalLessons: 0,
      secondsWatched: 0,
    });

    expect(result.completionRatio).toBe(0);
    expect(result.overCompletionLimit).toBe(false);
  });
});

describe("progressSinceRequest", () => {
  it("returns the difference between now and the request", () => {
    expect(
      progressSinceRequest(
        { completedLessons: 7, totalLessons: 20, secondsWatched: 3000 },
        { completedLessons: 4, totalLessons: 20, secondsWatched: 1200 }
      )
    ).toEqual({ lessons: 3, seconds: 1800 });
  });

  it("returns zero when nothing changed since the request", () => {
    const snapshot = {
      completedLessons: 4,
      totalLessons: 20,
      secondsWatched: 1200,
    };

    expect(progressSinceRequest(snapshot, snapshot)).toEqual({
      lessons: 0,
      seconds: 0,
    });
  });

  it("never returns a negative difference", () => {
    expect(
      progressSinceRequest(
        { completedLessons: 2, totalLessons: 20, secondsWatched: 100 },
        { completedLessons: 5, totalLessons: 20, secondsWatched: 900 }
      )
    ).toEqual({ lessons: 0, seconds: 0 });
  });
});

describe("formatDuration", () => {
  it("shows zero as zero minutes", () => {
    expect(formatDuration(0)).toBe("0m");
  });

  it("shows under an hour in minutes", () => {
    expect(formatDuration(2400)).toBe("40m");
  });

  it("shows hours and minutes together", () => {
    expect(formatDuration(7260)).toBe("2h 1m");
  });

  it("drops fractions of a minute rather than rounding up", () => {
    expect(formatDuration(59)).toBe("0m");
  });
});
