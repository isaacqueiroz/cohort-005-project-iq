// Pure rules for the Admin's refund review screen. No database here, so the
// review rules can be tested without opening data.db.

// The Refund Eligibility limits. refunds.server.ts re-exports these, so the
// Student-facing check and the Admin's view always read the same numbers.
export const REFUND_WINDOW_DAYS = 14;
export const REFUND_WATCH_LIMIT_SECONDS = 2 * 60 * 60;
export const REFUND_COMPLETION_LIMIT = 0.5;

export type ProgressSnapshot = {
  completedLessons: number;
  totalLessons: number;
  secondsWatched: number;
};

export type LimitCheck = {
  completionRatio: number;
  overCompletionLimit: boolean;
  overWatchLimit: boolean;
};

/**
 * Whether a Student's Progress is at or past the Refund Eligibility limits.
 * Both limits are inclusive: exactly half the lessons, or exactly two hours
 * watched, is already over.
 */
export function checkLimits(progress: ProgressSnapshot): LimitCheck {
  const completionRatio =
    progress.totalLessons === 0
      ? 0
      : progress.completedLessons / progress.totalLessons;

  return {
    completionRatio,
    overCompletionLimit: completionRatio >= REFUND_COMPLETION_LIMIT,
    overWatchLimit: progress.secondsWatched >= REFUND_WATCH_LIMIT_SECONDS,
  };
}

/**
 * How much a Student progressed after they asked for a Refund. Progress made
 * while a Refund Request is open still counts, so the Admin needs this figure.
 */
export function progressSinceRequest(
  now: ProgressSnapshot,
  atRequest: ProgressSnapshot
): { lessons: number; seconds: number } {
  return {
    lessons: Math.max(0, now.completedLessons - atRequest.completedLessons),
    seconds: Math.max(0, now.secondsWatched - atRequest.secondsWatched),
  };
}

/** Formats a watch time for the review screen: "0m", "40m", "2h 1m". */
export function formatDuration(seconds: number): string {
  const totalMinutes = Math.floor(Math.max(0, seconds) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}
