import { db } from "~/db";
import {
  seats,
  lessons,
  modules,
  purchases,
  refunds,
  lessonProgress,
  videoWatchEvents,
  LessonProgressStatus,
  RefundStatus,
} from "~/db/schema";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import {
  REFUND_COMPLETION_LIMIT,
  REFUND_WATCH_LIMIT_SECONDS,
  REFUND_WINDOW_DAYS,
} from "./refund-review";

export { REFUND_COMPLETION_LIMIT, REFUND_WATCH_LIMIT_SECONDS, REFUND_WINDOW_DAYS };

export type Purchase = typeof purchases.$inferSelect;

export type RefundIneligibleReason =
  | "not-purchased"
  | "request-open"
  | "seat-claimed"
  | "window-closed"
  | "watched-too-much"
  | "completed-too-much";

export type RefundEligibility =
  | {
      eligible: true;
      purchase: Purchase;
      refundableAmount: number;
      lastDayOfRefundWindow: string;
    }
  | { eligible: false; reason: RefundIneligibleReason };

// The refund window is counted in whole days, not hours: someone who buys at
// 23:00 should still get the whole of their fourteenth day.
export function calendarDay(when: Date): string {
  const year = when.getFullYear();
  const month = String(when.getMonth() + 1).padStart(2, "0");
  const day = String(when.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function lastDayOfRefundWindow(purchasedAtIso: string): string {
  const deadline = new Date(purchasedAtIso);
  deadline.setDate(deadline.getDate() + REFUND_WINDOW_DAYS);
  return calendarDay(deadline);
}

function getLatestPurchase(userId: number, courseId: number) {
  return db
    .select()
    .from(purchases)
    .where(and(eq(purchases.userId, userId), eq(purchases.courseId, courseId)))
    .orderBy(sql`${purchases.createdAt} desc`)
    .get();
}

function getOpenRefundRequest(purchaseId: number) {
  return db
    .select({ id: refunds.id })
    .from(refunds)
    .where(
      and(
        eq(refunds.purchaseId, purchaseId),
        eq(refunds.status, RefundStatus.Requested)
      )
    )
    .get();
}

function getClaimedSeat(purchaseId: number) {
  return db
    .select({ id: seats.id })
    .from(seats)
    .where(
      and(eq(seats.purchaseId, purchaseId), isNotNull(seats.claimedAt))
    )
    .get();
}

function getLessonIdsForCourse(courseId: number): number[] {
  const rows = db
    .select({ id: lessons.id })
    .from(lessons)
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .where(eq(modules.courseId, courseId))
    .all();

  return rows.map((row) => row.id);
}

function getCompletedLessonCount(userId: number, lessonIds: number[]) {
  if (lessonIds.length === 0) return 0;

  const result = db
    .select({ count: sql<number>`count(*)` })
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.userId, userId),
        eq(lessonProgress.status, LessonProgressStatus.Completed),
        inArray(lessonProgress.lessonId, lessonIds)
      )
    )
    .get();

  return result?.count ?? 0;
}

function getSecondsWatched(userId: number, lessonIds: number[]) {
  if (lessonIds.length === 0) return 0;

  const furthestPerLesson = db
    .select({
      furthest: sql<number>`max(${videoWatchEvents.positionSeconds})`,
    })
    .from(videoWatchEvents)
    .where(
      and(
        eq(videoWatchEvents.userId, userId),
        inArray(videoWatchEvents.lessonId, lessonIds)
      )
    )
    .groupBy(videoWatchEvents.lessonId)
    .all();

  return furthestPerLesson.reduce((total, row) => total + row.furthest, 0);
}

/**
 * The single source of truth for whether a Student can request a Refund for
 * a course right now. The Refundable Amount is always what was paid.
 */
export function getRefundEligibility(
  userId: number,
  course: { id: number }
): RefundEligibility {
  const purchase = getLatestPurchase(userId, course.id);
  if (!purchase) return { eligible: false, reason: "not-purchased" };

  if (getOpenRefundRequest(purchase.id)) {
    return { eligible: false, reason: "request-open" };
  }

  // A seat claimed from a team Purchase belongs to the team, so the whole
  // Purchase is ineligible.
  if (getClaimedSeat(purchase.id)) {
    return { eligible: false, reason: "seat-claimed" };
  }

  const today = calendarDay(new Date());
  const purchasedDay = calendarDay(new Date(purchase.createdAt));
  const lastDay = lastDayOfRefundWindow(purchase.createdAt);
  if (today < purchasedDay || today > lastDay) {
    return { eligible: false, reason: "window-closed" };
  }

  const lessonIds = getLessonIdsForCourse(course.id);

  if (lessonIds.length > 0) {
    const completedCount = getCompletedLessonCount(userId, lessonIds);
    if (completedCount / lessonIds.length >= REFUND_COMPLETION_LIMIT) {
      return { eligible: false, reason: "completed-too-much" };
    }
  }

  if (getSecondsWatched(userId, lessonIds) >= REFUND_WATCH_LIMIT_SECONDS) {
    return { eligible: false, reason: "watched-too-much" };
  }

  return {
    eligible: true,
    purchase,
    refundableAmount: purchase.amountPaid,
    lastDayOfRefundWindow: lastDay,
  };
}
