import { data } from "react-router";
import { alias } from "drizzle-orm/sqlite-core";
import { and, asc, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { db } from "~/db";
import {
  courseRatings,
  courses,
  enrollments,
  lessonProgress,
  lessons,
  modules,
  purchases,
  quizAttempts,
  quizzes,
  refunds,
  seats,
  users,
  videoWatchEvents,
  LessonProgressStatus,
  RefundStatus,
} from "~/db/schema";
import { getDiscountForCountry } from "~/lib/ppp";
import { formatPrice } from "~/lib/utils";
import { lastDayOfRefundWindow } from "~/lib/refunds.server";
import {
  checkLimits,
  progressSinceRequest,
  type LimitCheck,
  type ProgressSnapshot,
} from "~/lib/refund-review";

export type RefundQueueRow = {
  id: number;
  buyerName: string;
  courseTitle: string;
  isTeamPurchase: boolean;
  seatCount: number;
  amountPaid: number;
  requestedAt: string;
  status: RefundStatus;
  resolvedAt: string | null;
};

export type ReviewModule = {
  id: number;
  title: string;
  completedLessons: number;
  totalLessons: number;
  quizzes: { title: string; bestScore: number | null; passed: boolean }[];
};

export type RefundReview = {
  request: {
    id: number;
    status: RefundStatus;
    reason: string;
    requestedAt: string;
    resolvedAt: string | null;
    decisionNote: string | null;
    amountRefunded: number | null;
    resolvedByName: string | null;
  };
  buyer: { id: number; name: string; email: string };
  course: { id: number; title: string; slug: string };
  purchase: {
    id: number;
    amountPaid: number;
    country: string | null;
    createdAt: string;
    isPppPrice: boolean;
    lastDayOfRefundWindow: string;
    refundableAmount: number;
  };
  seats: { total: number; claimed: number } | null;
  progress: null | {
    now: ProgressSnapshot;
    atRequest: ProgressSnapshot;
    limits: LimitCheck;
    modules: ReviewModule[];
  };
  history: {
    id: number;
    courseTitle: string;
    status: RefundStatus;
    requestedAt: string;
  }[];
};

// ─── Queue ───

export function listRefundRequests(tab: "open" | "decided"): RefundQueueRow[] {
  const rows = db
    .select({
      id: refunds.id,
      buyerName: users.name,
      courseTitle: courses.title,
      amountPaid: purchases.amountPaid,
      purchaseId: purchases.id,
      requestedAt: refunds.requestedAt,
      status: refunds.status,
      resolvedAt: refunds.resolvedAt,
    })
    .from(refunds)
    .innerJoin(purchases, eq(refunds.purchaseId, purchases.id))
    .innerJoin(users, eq(purchases.userId, users.id))
    .innerJoin(courses, eq(purchases.courseId, courses.id))
    .where(
      tab === "open"
        ? eq(refunds.status, RefundStatus.Requested)
        : inArray(refunds.status, [
            RefundStatus.Approved,
            RefundStatus.Declined,
          ])
    )
    .orderBy(
      tab === "open" ? asc(refunds.requestedAt) : desc(refunds.resolvedAt)
    )
    .all();

  const seatCounts = countSeatsByPurchase(rows.map((row) => row.purchaseId));

  return rows.map((row) => {
    const seatCount = seatCounts.get(row.purchaseId) ?? 0;
    return {
      id: row.id,
      buyerName: row.buyerName,
      courseTitle: row.courseTitle,
      isTeamPurchase: seatCount > 0,
      seatCount,
      amountPaid: row.amountPaid,
      requestedAt: row.requestedAt,
      status: row.status,
      resolvedAt: row.resolvedAt,
    };
  });
}

function countSeatsByPurchase(purchaseIds: number[]): Map<number, number> {
  if (purchaseIds.length === 0) return new Map();

  const counts = db
    .select({
      purchaseId: seats.purchaseId,
      count: sql<number>`count(*)`,
    })
    .from(seats)
    .where(inArray(seats.purchaseId, purchaseIds))
    .groupBy(seats.purchaseId)
    .all();

  return new Map(counts.map((row) => [row.purchaseId, row.count]));
}

// ─── Review ───

// Progress is measured the same way as refunds.server.ts: lessons completed
// and the furthest video position per lesson. `before` limits both to what
// had happened by the time the Refund Request was opened.
function completedLessonIds(
  userId: number,
  lessonIds: number[],
  before?: string
): Set<number> {
  if (lessonIds.length === 0) return new Set();

  const rows = db
    .select({ lessonId: lessonProgress.lessonId })
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.userId, userId),
        eq(lessonProgress.status, LessonProgressStatus.Completed),
        inArray(lessonProgress.lessonId, lessonIds),
        before ? lte(lessonProgress.completedAt, before) : undefined
      )
    )
    .all();

  return new Set(rows.map((row) => row.lessonId));
}

function secondsWatched(
  userId: number,
  lessonIds: number[],
  before?: string
): number {
  if (lessonIds.length === 0) return 0;

  const furthestPerLesson = db
    .select({
      furthest: sql<number>`max(${videoWatchEvents.positionSeconds})`,
    })
    .from(videoWatchEvents)
    .where(
      and(
        eq(videoWatchEvents.userId, userId),
        inArray(videoWatchEvents.lessonId, lessonIds),
        before ? lte(videoWatchEvents.createdAt, before) : undefined
      )
    )
    .groupBy(videoWatchEvents.lessonId)
    .all();

  return furthestPerLesson.reduce((total, row) => total + row.furthest, 0);
}

function getProgressModules(courseId: number, buyerId: number): ReviewModule[] {
  const courseModules = db
    .select({ id: modules.id, title: modules.title })
    .from(modules)
    .where(eq(modules.courseId, courseId))
    .orderBy(asc(modules.position))
    .all();

  const courseLessons = db
    .select({ id: lessons.id, moduleId: lessons.moduleId })
    .from(lessons)
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .where(eq(modules.courseId, courseId))
    .all();

  const lessonIds = courseLessons.map((lesson) => lesson.id);
  const completed = completedLessonIds(buyerId, lessonIds);

  const quizRows =
    lessonIds.length === 0
      ? []
      : db
          .select({
            id: quizzes.id,
            lessonId: quizzes.lessonId,
            title: quizzes.title,
          })
          .from(quizzes)
          .where(inArray(quizzes.lessonId, lessonIds))
          .orderBy(asc(quizzes.id))
          .all();

  const quizIds = quizRows.map((quiz) => quiz.id);
  const attempts =
    quizIds.length === 0
      ? []
      : db
          .select({
            quizId: quizAttempts.quizId,
            score: quizAttempts.score,
            passed: quizAttempts.passed,
          })
          .from(quizAttempts)
          .where(
            and(
              eq(quizAttempts.userId, buyerId),
              inArray(quizAttempts.quizId, quizIds)
            )
          )
          .all();

  const moduleIdByLesson = new Map(
    courseLessons.map((lesson) => [lesson.id, lesson.moduleId])
  );

  return courseModules.map((courseModule) => {
    const moduleLessonIds = courseLessons
      .filter((lesson) => lesson.moduleId === courseModule.id)
      .map((lesson) => lesson.id);

    const quizzesInModule = quizRows
      .filter((quiz) => moduleIdByLesson.get(quiz.lessonId) === courseModule.id)
      .map((quiz) => {
        const quizAttemptRows = attempts.filter(
          (attempt) => attempt.quizId === quiz.id
        );
        const scores = quizAttemptRows.map((attempt) => attempt.score);
        return {
          title: quiz.title,
          bestScore: scores.length > 0 ? Math.max(...scores) : null,
          passed: quizAttemptRows.some((attempt) => attempt.passed),
        };
      });

    return {
      id: courseModule.id,
      title: courseModule.title,
      completedLessons: moduleLessonIds.filter((id) => completed.has(id))
        .length,
      totalLessons: moduleLessonIds.length,
      quizzes: quizzesInModule,
    };
  });
}

export function getRefundReview(refundId: number): RefundReview | null {
  const resolver = alias(users, "resolver");

  const row = db
    .select({
      refund: refunds,
      purchase: purchases,
      buyerId: users.id,
      buyerName: users.name,
      buyerEmail: users.email,
      courseId: courses.id,
      courseTitle: courses.title,
      courseSlug: courses.slug,
      resolvedByName: resolver.name,
    })
    .from(refunds)
    .innerJoin(purchases, eq(refunds.purchaseId, purchases.id))
    .innerJoin(users, eq(purchases.userId, users.id))
    .innerJoin(courses, eq(purchases.courseId, courses.id))
    .leftJoin(resolver, eq(refunds.resolvedByUserId, resolver.id))
    .where(eq(refunds.id, refundId))
    .get();

  if (!row) return null;

  const { refund, purchase } = row;

  const seatRows = db
    .select({ claimedAt: seats.claimedAt })
    .from(seats)
    .where(eq(seats.purchaseId, purchase.id))
    .all();

  const isTeamPurchase = seatRows.length > 0;

  const history = db
    .select({
      id: refunds.id,
      courseTitle: courses.title,
      status: refunds.status,
      requestedAt: refunds.requestedAt,
    })
    .from(refunds)
    .innerJoin(purchases, eq(refunds.purchaseId, purchases.id))
    .innerJoin(courses, eq(purchases.courseId, courses.id))
    .where(
      and(eq(purchases.userId, row.buyerId), sql`${refunds.id} <> ${refund.id}`)
    )
    .orderBy(desc(refunds.requestedAt))
    .all();

  const lessonIds = db
    .select({ id: lessons.id })
    .from(lessons)
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .where(eq(modules.courseId, row.courseId))
    .all()
    .map((lesson) => lesson.id);

  let progress: RefundReview["progress"] = null;

  if (!isTeamPurchase) {
    const now: ProgressSnapshot = {
      completedLessons: completedLessonIds(row.buyerId, lessonIds).size,
      totalLessons: lessonIds.length,
      secondsWatched: secondsWatched(row.buyerId, lessonIds),
    };
    const atRequest: ProgressSnapshot = {
      completedLessons: completedLessonIds(
        row.buyerId,
        lessonIds,
        refund.requestedAt
      ).size,
      totalLessons: lessonIds.length,
      secondsWatched: secondsWatched(
        row.buyerId,
        lessonIds,
        refund.requestedAt
      ),
    };

    progress = {
      now,
      atRequest,
      limits: checkLimits(now),
      modules: getProgressModules(row.courseId, row.buyerId),
    };
  }

  return {
    request: {
      id: refund.id,
      status: refund.status,
      reason: refund.reason,
      requestedAt: refund.requestedAt,
      resolvedAt: refund.resolvedAt,
      decisionNote: refund.decisionNote,
      amountRefunded: refund.amountRefunded,
      resolvedByName: row.resolvedByName,
    },
    buyer: { id: row.buyerId, name: row.buyerName, email: row.buyerEmail },
    course: { id: row.courseId, title: row.courseTitle, slug: row.courseSlug },
    purchase: {
      id: purchase.id,
      amountPaid: purchase.amountPaid,
      country: purchase.country,
      createdAt: purchase.createdAt,
      isPppPrice: getDiscountForCountry(purchase.country) > 0,
      lastDayOfRefundWindow: lastDayOfRefundWindow(purchase.createdAt),
      refundableAmount: purchase.amountPaid,
    },
    seats: isTeamPurchase
      ? {
          total: seatRows.length,
          claimed: seatRows.filter((seat) => seat.claimedAt !== null).length,
        }
      : null,
    progress,
    history,
  };
}

// ─── Decisions ───

type DecisionContext = {
  refundId: number;
  status: RefundStatus;
  purchaseId: number;
  purchaseUserId: number;
  courseId: number;
  amountPaid: number;
  buyerName: string;
  buyerEmail: string;
  courseTitle: string;
};

// Loads a Refund Request for a decision. Throws if it is missing or already
// decided. Runs inside the transaction for approvals so the check and the write
// cannot be separated by another decision.
function loadDecisionContext(
  executor: Pick<typeof db, "select">,
  refundId: number
): DecisionContext {
  const row = executor
    .select({
      refundId: refunds.id,
      status: refunds.status,
      purchaseId: purchases.id,
      purchaseUserId: purchases.userId,
      courseId: purchases.courseId,
      amountPaid: purchases.amountPaid,
      buyerName: users.name,
      buyerEmail: users.email,
      courseTitle: courses.title,
    })
    .from(refunds)
    .innerJoin(purchases, eq(refunds.purchaseId, purchases.id))
    .innerJoin(users, eq(purchases.userId, users.id))
    .innerJoin(courses, eq(purchases.courseId, courses.id))
    .where(eq(refunds.id, refundId))
    .get();

  if (!row) throw data("Refund Request not found", { status: 404 });

  if (row.status !== RefundStatus.Requested) {
    throw data("This Refund Request has already been decided.", {
      status: 409,
    });
  }

  return row;
}

function sendDecisionEmail(email: {
  to: string;
  subject: string;
  body: string;
}) {
  console.log(`[email] to=${email.to} subject=${email.subject}\n${email.body}`);
}

function buildApprovalEmail(input: {
  context: DecisionContext;
  isSoloPurchase: boolean;
  note: string | null;
}) {
  const { context } = input;
  const body = [
    `Hi ${context.buyerName},`,
    "",
    `Your Refund Request for "${context.courseTitle}" has been approved.`,
    `The Refund is for ${formatPrice(context.amountPaid)}, the amount you paid.`,
    ...(input.isSoloPurchase
      ? [
          "",
          "Your access to the course has ended. Your progress is kept, so it will be there if you buy the course again.",
        ]
      : []),
    ...(input.note ? ["", "Note from the Cadence team:", input.note] : []),
    "",
    "— The Cadence team",
  ];

  return {
    to: context.buyerEmail,
    subject: `Refund approved — ${context.courseTitle}`,
    body: body.join("\n"),
  };
}

function buildDeclinedEmail(input: { context: DecisionContext; note: string }) {
  const { context } = input;
  return {
    to: context.buyerEmail,
    subject: `Refund Request declined — ${context.courseTitle}`,
    body: [
      `Hi ${context.buyerName},`,
      "",
      `We have declined your Refund Request for "${context.courseTitle}".`,
      "",
      "Note from the Cadence team:",
      input.note,
      "",
      "If your Purchase is still inside the Refund Window, you may open a new Refund Request.",
      "",
      "— The Cadence team",
    ].join("\n"),
  };
}

export function approveRefundRequest(input: {
  refundId: number;
  adminUserId: number;
  note: string | null;
}): void {
  const note = input.note?.trim() ? input.note.trim() : null;

  const email = db.transaction((tx) => {
    const context = loadDecisionContext(tx, input.refundId);

    const soloSeat = tx
      .select({ id: seats.id })
      .from(seats)
      .where(eq(seats.purchaseId, context.purchaseId))
      .get();
    const isSoloPurchase = !soloSeat;

    tx.update(refunds)
      .set({
        status: RefundStatus.Approved,
        amountRefunded: context.amountPaid,
        resolvedAt: new Date().toISOString(),
        resolvedByUserId: input.adminUserId,
        decisionNote: note,
      })
      .where(eq(refunds.id, input.refundId))
      .run();

    // Approval ends the Enrollment and the course rating that the solo Purchase
    // gave. Progress, video watch events, quiz attempts and comments stay, per
    // ADR 0001. Seats are not touched: the seat decision is deferred.
    if (isSoloPurchase) {
      tx.delete(enrollments)
        .where(
          and(
            eq(enrollments.userId, context.purchaseUserId),
            eq(enrollments.courseId, context.courseId)
          )
        )
        .run();

      tx.delete(courseRatings)
        .where(
          and(
            eq(courseRatings.userId, context.purchaseUserId),
            eq(courseRatings.courseId, context.courseId)
          )
        )
        .run();
    }

    return buildApprovalEmail({ context, isSoloPurchase, note });
  });

  sendDecisionEmail(email);
}

export function declineRefundRequest(input: {
  refundId: number;
  adminUserId: number;
  note: string;
}): void {
  const note = input.note.trim();
  if (note === "") {
    throw data("Tell the Buyer why the Refund Request was declined.", {
      status: 400,
    });
  }

  const context = loadDecisionContext(db, input.refundId);

  db.update(refunds)
    .set({
      status: RefundStatus.Declined,
      resolvedAt: new Date().toISOString(),
      resolvedByUserId: input.adminUserId,
      decisionNote: note,
    })
    .where(eq(refunds.id, input.refundId))
    .run();

  sendDecisionEmail(buildDeclinedEmail({ context, note }));
}
