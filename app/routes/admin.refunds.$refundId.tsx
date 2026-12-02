import type { ReactNode } from "react";
import { useFetcher } from "react-router";
import { z } from "zod";
import type { Route } from "./+types/admin.refunds.$refundId";
import { getCurrentUserId } from "~/lib/session";
import { parseFormData, parseParams } from "~/lib/validation";
import { UserRole, RefundStatus, users } from "~/db/schema";
import { db } from "~/db";
import { eq } from "drizzle-orm";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { AlertTriangle } from "lucide-react";
import { data, isRouteErrorResponse, Link, redirect } from "react-router";
import { cn, formatPrice } from "~/lib/utils";
import { calendarDay } from "~/lib/refunds.server";
import {
  approveRefundRequest,
  declineRefundRequest,
  getRefundReview,
} from "~/lib/refund-review.server";
import { formatDuration, progressSinceRequest } from "~/lib/refund-review";

const refundParamsSchema = z.object({
  refundId: z.coerce.number().int().positive(),
});

const decisionSchema = z.discriminatedUnion("intent", [
  z.object({
    intent: z.literal("approve"),
    note: z
      .string()
      .trim()
      .max(1000, "Keep the note under 1000 characters.")
      .optional(),
  }),
  z.object({
    intent: z.literal("decline"),
    note: z
      .string()
      .trim()
      .min(1, "Write a note for the Buyer.")
      .max(1000, "Keep the note under 1000 characters."),
  }),
]);

function getUserById(id: number) {
  return db.select().from(users).where(eq(users.id, id)).get();
}

export function meta({ loaderData }: Route.MetaArgs) {
  const title = loaderData
    ? `Refund Request — ${loaderData.review.course.title} — Cadence`
    : "Refund Request — Cadence";
  return [
    { title },
    { name: "description", content: "Review and decide a Refund Request" },
  ];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const currentUserId = await getCurrentUserId(request);

  if (!currentUserId) {
    throw data("Select a user from the DevUI panel to review refunds.", {
      status: 401,
    });
  }

  const currentUser = getUserById(currentUserId);

  if (!currentUser || currentUser.role !== UserRole.Admin) {
    throw data("Only admins can access this page.", {
      status: 403,
    });
  }

  const { refundId } = parseParams(params, refundParamsSchema);
  const review = getRefundReview(refundId);

  if (!review) throw data("Refund Request not found", { status: 404 });

  const windowClosed =
    calendarDay(new Date()) > review.purchase.lastDayOfRefundWindow;

  return { review, windowClosed };
}

export async function action({ request, params }: Route.ActionArgs) {
  const currentUserId = await getCurrentUserId(request);

  if (!currentUserId) {
    throw data("You must be logged in.", { status: 401 });
  }

  const currentUser = getUserById(currentUserId);
  if (!currentUser || currentUser.role !== UserRole.Admin) {
    throw data("Only admins can decide Refund Requests.", { status: 403 });
  }

  const { refundId } = parseParams(params, refundParamsSchema);

  const formData = await request.formData();
  const parsed = parseFormData(formData, decisionSchema);

  if (!parsed.success) {
    return data({ errors: parsed.errors }, { status: 400 });
  }

  if (parsed.data.intent === "approve") {
    approveRefundRequest({
      refundId,
      adminUserId: currentUserId,
      note: parsed.data.note ?? null,
    });
  } else {
    declineRefundRequest({
      refundId,
      adminUserId: currentUserId,
      note: parsed.data.note,
    });
  }

  return redirect("/admin/refunds");
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// The window end is a calendar day ("YYYY-MM-DD"). Parsing it as local time
// keeps it on that day in every timezone.
function formatDay(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function percent(ratio: number) {
  return Math.round(ratio * 100);
}

function statusBadge(status: RefundStatus) {
  switch (status) {
    case RefundStatus.Requested:
      return (
        <span className="inline-flex items-center rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-medium text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
          Requested
        </span>
      );
    case RefundStatus.Approved:
      return (
        <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-400">
          Approved
        </span>
      );
    case RefundStatus.Declined:
      return (
        <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-800 dark:bg-gray-900/30 dark:text-gray-400">
          Declined
        </span>
      );
    default:
      return null;
  }
}

function LimitIndicator({ over }: { over: boolean }) {
  return over ? (
    <span className="font-medium text-amber-600 dark:text-amber-400">⚠</span>
  ) : (
    <span className="font-medium text-green-600 dark:text-green-400">✓</span>
  );
}

function ProgressBar({ ratio }: { ratio: number }) {
  const width = Math.min(100, Math.max(0, percent(ratio)));
  return (
    <div className="h-2 w-full rounded-full bg-muted">
      <div
        className="h-2 rounded-full bg-primary"
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

function quizLine(quiz: {
  title: string;
  bestScore: number | null;
  passed: boolean;
}) {
  if (quiz.bestScore === null) return `Quiz ${quiz.title}: not attempted`;
  const best = percent(quiz.bestScore);
  return quiz.passed
    ? `Quiz ${quiz.title}: passed (best ${best}%)`
    : `Quiz ${quiz.title}: not passed (best ${best}%)`;
}

function DecisionForm({
  intent,
  error,
  children,
}: {
  intent: "approve" | "decline";
  error: string | undefined;
  children: ReactNode;
}) {
  return (
    <>
      <input type="hidden" name="intent" value={intent} />
      {children}
      {error && <p className="mt-1 text-sm text-destructive">{error}</p>}
    </>
  );
}

export default function AdminRefundReview({
  loaderData,
}: Route.ComponentProps) {
  const { review, windowClosed } = loaderData;
  const { request, buyer, course, purchase, seats, progress, history } =
    review;
  const isRequested = request.status === RefundStatus.Requested;

  const approveFetcher = useFetcher<typeof action>();
  const declineFetcher = useFetcher<typeof action>();

  const approveErrors =
    approveFetcher.data && "errors" in approveFetcher.data
      ? approveFetcher.data.errors
      : undefined;
  const declineErrors =
    declineFetcher.data && "errors" in declineFetcher.data
      ? declineFetcher.data.errors
      : undefined;

  const sinceRequest = progress
    ? progressSinceRequest(progress.now, progress.atRequest)
    : null;
  const overLimit =
    progress !== null &&
    (progress.limits.overCompletionLimit || progress.limits.overWatchLimit);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6 lg:p-8">
      <nav className="text-sm text-muted-foreground">
        <Link to="/admin/refunds" className="hover:text-foreground">
          ← All Refund Requests
        </Link>
      </nav>

      {/* 1. Header */}
      <Card>
        <CardContent className="flex flex-wrap items-start justify-between gap-4 p-6">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold">{buyer.name}</h1>
            <p className="text-sm text-muted-foreground">{buyer.email}</p>
            <Link
              to={`/courses/${course.slug}`}
              className="mt-2 inline-block text-sm font-medium hover:underline"
            >
              {course.title}
            </Link>
          </div>
          {statusBadge(request.status)}
        </CardContent>
      </Card>

      {/* 2. Purchase */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Purchase</h2>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            <span className="text-muted-foreground">Amount paid: </span>
            {formatPrice(purchase.amountPaid)}
            {purchase.isPppPrice && (
              <span className="text-muted-foreground">
                {" "}
                · PPP Price ({purchase.country})
              </span>
            )}
          </p>
          <p>
            <span className="text-muted-foreground">Bought: </span>
            {formatDate(purchase.createdAt)}
          </p>
          <p>
            <span className="text-muted-foreground">Refund Window ends </span>
            {formatDay(purchase.lastDayOfRefundWindow)}
          </p>
          {windowClosed && (
            <p className="text-muted-foreground">
              Window has closed — this request can still be decided because it
              was opened inside it.
            </p>
          )}
        </CardContent>
      </Card>

      {/* 3. Reason */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Reason</h2>
        </CardHeader>
        <CardContent>
          <blockquote className="whitespace-pre-line border-l-2 border-border pl-4 text-sm italic">
            {request.reason}
          </blockquote>
        </CardContent>
      </Card>

      {/* 4. Progress */}
      {progress && sinceRequest && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold">Progress</h2>
          </CardHeader>
          <CardContent className="space-y-6">
            {overLimit && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-200">
                This Student is now over a Refund Eligibility limit. They kept
                access while the request was open. You can still approve.
              </div>
            )}

            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2">
                <LimitIndicator over={progress.limits.overCompletionLimit} />
                <span>
                  Lessons completed: {progress.now.completedLessons} /{" "}
                  {progress.now.totalLessons} (
                  {percent(progress.limits.completionRatio)}%)
                </span>
                <span className="text-muted-foreground">· limit under 50%</span>
              </p>
              <p className="flex items-center gap-2">
                <LimitIndicator over={progress.limits.overWatchLimit} />
                <span>
                  Video watched: {formatDuration(progress.now.secondsWatched)}
                </span>
                <span className="text-muted-foreground">· limit under 2h</span>
              </p>
              <p className="text-muted-foreground">
                Since the request was opened: +{sinceRequest.lessons} lessons, +
                {formatDuration(sinceRequest.seconds)} watched
              </p>
            </div>

            <div className="space-y-4">
              {progress.modules.map((courseModule) => (
                <div key={courseModule.id} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-4 text-sm">
                    <span className="font-medium">{courseModule.title}</span>
                    <span className="text-muted-foreground">
                      {courseModule.completedLessons} /{" "}
                      {courseModule.totalLessons} lessons
                    </span>
                  </div>
                  <ProgressBar
                    ratio={
                      courseModule.totalLessons === 0
                        ? 0
                        : courseModule.completedLessons /
                          courseModule.totalLessons
                    }
                  />
                  {courseModule.quizzes.map((quiz) => (
                    <p
                      key={quiz.title}
                      className={cn(
                        "text-xs",
                        quiz.bestScore === null
                          ? "text-muted-foreground"
                          : quiz.passed
                            ? "text-green-700 dark:text-green-400"
                            : "text-amber-700 dark:text-amber-400"
                      )}
                    >
                      {quizLine(quiz)}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 5. Seats */}
      {seats && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold">Seats</h2>
          </CardHeader>
          <CardContent className="text-sm">
            Team Purchase: {seats.total} Seats bought, {seats.claimed} Claimed.
          </CardContent>
        </Card>
      )}

      {/* 6. History */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Other Refund Requests</h2>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No other Refund Requests.
            </p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {history.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-4 py-2"
                >
                  <span>{entry.courseTitle}</span>
                  <span className="flex items-center gap-3">
                    {statusBadge(entry.status)}
                    <span className="text-muted-foreground">
                      {formatDate(entry.requestedAt)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* 7. Decision */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Decision</h2>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isRequested ? (
            <div className="space-y-2 text-sm">
              <p>
                {request.status === RefundStatus.Approved ? "Approved" : "Declined"}
                {request.resolvedAt && <> on {formatDate(request.resolvedAt)}</>}
                {request.resolvedByName && <> by {request.resolvedByName}</>}.
              </p>
              {request.amountRefunded !== null && (
                <p>Refunded: {formatPrice(request.amountRefunded)}</p>
              )}
              {request.decisionNote && (
                <blockquote className="whitespace-pre-line border-l-2 border-border pl-4 italic">
                  {request.decisionNote}
                </blockquote>
              )}
            </div>
          ) : (
            <>
              <p className="text-sm">
                Refund amount: {formatPrice(purchase.refundableAmount)}. Refunds
                are recorded here; the money is returned outside Cadence.
              </p>

              <approveFetcher.Form
                method="post"
                className="space-y-3"
                onSubmit={(event) => {
                  const confirmed = window.confirm(
                    `Approve a Refund of ${formatPrice(purchase.refundableAmount)}? This ends the Student's Enrollment and removes their rating. Their Progress is kept.`
                  );
                  if (!confirmed) event.preventDefault();
                }}
              >
                <DecisionForm intent="approve" error={approveErrors?.note}>
                  <Label htmlFor="approve-note">Note to the Buyer (optional)</Label>
                  <Textarea id="approve-note" name="note" rows={3} />
                  <div className="mt-3">
                    <Button
                      type="submit"
                      disabled={approveFetcher.state !== "idle"}
                    >
                      Approve Refund
                    </Button>
                  </div>
                </DecisionForm>
              </approveFetcher.Form>

              <declineFetcher.Form method="post" className="space-y-3">
                <DecisionForm intent="decline" error={declineErrors?.note}>
                  <Label htmlFor="decline-note">
                    Why is this declined? (sent to the Buyer)
                  </Label>
                  <Textarea
                    id="decline-note"
                    name="note"
                    rows={3}
                    required
                  />
                  <div className="mt-3">
                    <Button
                      type="submit"
                      variant="outline"
                      disabled={declineFetcher.state !== "idle"}
                    >
                      Decline
                    </Button>
                  </div>
                </DecisionForm>
              </declineFetcher.Form>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "Something went wrong";
  let message = "An unexpected error occurred while loading this Refund Request.";

  if (isRouteErrorResponse(error)) {
    if (error.status === 401) {
      title = "Sign in required";
      message = typeof error.data === "string" ? error.data : "Please select a user from the DevUI panel.";
    } else if (error.status === 403) {
      title = "Access denied";
      message = typeof error.data === "string" ? error.data : "Only admins can access this page.";
    } else if (error.status === 404) {
      title = "Not found";
      message = typeof error.data === "string" ? error.data : "Refund Request not found.";
    } else {
      title = `Error ${error.status}`;
      message = typeof error.data === "string" ? error.data : error.statusText;
    }
  }

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-6">
      <div className="text-center">
        <AlertTriangle className="mx-auto mb-4 size-12 text-muted-foreground" />
        <h1 className="mb-2 text-2xl font-bold">{title}</h1>
        <p className="mb-6 text-muted-foreground">{message}</p>
        <div className="flex items-center justify-center gap-3">
          <Link to="/admin/refunds">
            <Button>All Refund Requests</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
