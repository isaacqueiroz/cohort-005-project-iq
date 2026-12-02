import { z } from "zod";
import type { Route } from "./+types/admin.refunds";
import { getCurrentUserId } from "~/lib/session";
import { UserRole, RefundStatus, users } from "~/db/schema";
import { db } from "~/db";
import { eq } from "drizzle-orm";
import { Card, CardContent } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { AlertTriangle, ReceiptText } from "lucide-react";
import { data, isRouteErrorResponse, Link } from "react-router";
import { cn, formatPrice } from "~/lib/utils";
import {
  listRefundRequests,
  type RefundQueueRow,
} from "~/lib/refund-review.server";

const tabSchema = z.enum(["open", "decided"]).catch("open");

function getUserById(id: number) {
  return db.select().from(users).where(eq(users.id, id)).get();
}

export function meta() {
  return [
    { title: "Refund Requests — Cadence" },
    { name: "description", content: "Review and decide Refund Requests" },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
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

  const url = new URL(request.url);
  const tab = tabSchema.parse(url.searchParams.get("tab"));

  const requests = listRefundRequests(tab);
  const openCount =
    tab === "open" ? requests.length : listRefundRequests("open").length;

  return { tab, requests, openCount };
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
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

function RequestRow({
  request,
  showStatus,
}: {
  request: RefundQueueRow;
  showStatus: boolean;
}) {
  const href = `/admin/refunds/${request.id}`;
  const cellClass = "block px-4 py-3";

  return (
    <tr className="border-b border-border last:border-0 hover:bg-muted/30">
      <td>
        <Link to={href} className={cellClass}>
          <span className="text-sm font-medium">{request.buyerName}</span>
        </Link>
      </td>
      <td>
        <Link to={href} className={cellClass}>
          <span className="text-sm">
            {request.courseTitle}
            {request.isTeamPurchase && (
              <span className="text-muted-foreground">
                {" "}· team, {request.seatCount} Seats
              </span>
            )}
          </span>
        </Link>
      </td>
      <td>
        <Link to={href} className={cellClass}>
          <span className="text-sm text-muted-foreground">
            {formatPrice(request.amountPaid)}
          </span>
        </Link>
      </td>
      <td>
        <Link to={href} className={cellClass}>
          <span className="text-sm text-muted-foreground">
            {formatDate(request.requestedAt)}
          </span>
        </Link>
      </td>
      {showStatus && (
        <>
          <td>
            <Link to={href} className={cellClass}>
              {statusBadge(request.status)}
            </Link>
          </td>
          <td>
            <Link to={href} className={cellClass}>
              <span className="text-sm text-muted-foreground">
                {request.resolvedAt ? formatDate(request.resolvedAt) : "—"}
              </span>
            </Link>
          </td>
        </>
      )}
    </tr>
  );
}

function RequestRowSkeleton() {
  return (
    <tr className="border-b border-border last:border-0">
      <td className="px-4 py-3"><Skeleton className="h-4 w-32" /></td>
      <td className="px-4 py-3"><Skeleton className="h-4 w-48" /></td>
      <td className="px-4 py-3"><Skeleton className="h-4 w-12" /></td>
      <td className="px-4 py-3"><Skeleton className="h-4 w-24" /></td>
    </tr>
  );
}

const headerClass =
  "px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground";

export function HydrateFallback() {
  return (
    <div className="mx-auto max-w-7xl p-6 lg:p-8">
      <div className="mb-8">
        <Skeleton className="h-9 w-52" />
        <Skeleton className="mt-2 h-5 w-72" />
      </div>
      <Card>
        <CardContent className="p-0">
          <table className="w-full">
            <tbody>
              {Array.from({ length: 4 }).map((_, i) => (
                <RequestRowSkeleton key={i} />
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminRefunds({ loaderData }: Route.ComponentProps) {
  const { tab, requests, openCount } = loaderData;
  const isOpenTab = tab === "open";

  return (
    <div className="mx-auto max-w-7xl p-6 lg:p-8">
      {/* Breadcrumb */}
      <nav className="mb-6 text-sm text-muted-foreground">
        <Link to="/" className="hover:text-foreground">
          Home
        </Link>
        <span className="mx-2">/</span>
        <span className="text-foreground">Refund Requests</span>
      </nav>

      <div className="mb-8">
        <h1 className="text-3xl font-bold">Refund Requests</h1>
        <p className="mt-1 text-muted-foreground">
          Review what Buyers have asked for and decide each Refund Request
        </p>
      </div>

      <div className="mb-4 flex items-center gap-2 border-b border-border">
        <Link
          to="?tab=open"
          className={cn(
            "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
            isOpenTab
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          Open ({openCount})
        </Link>
        <Link
          to="?tab=decided"
          className={cn(
            "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors",
            !isOpenTab
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          Decided
        </Link>
      </div>

      {requests.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <ReceiptText className="mx-auto mb-3 size-8 text-muted-foreground/50" />
            <p className="text-muted-foreground">
              {isOpenTab
                ? "No open Refund Requests."
                : "No decided Refund Requests yet."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className={headerClass}>Buyer</th>
                    <th className={headerClass}>Course</th>
                    <th className={headerClass}>Paid</th>
                    <th className={headerClass}>Opened</th>
                    {!isOpenTab && (
                      <>
                        <th className={headerClass}>Status</th>
                        <th className={headerClass}>Decided</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => (
                    <RequestRow
                      key={request.id}
                      request={request}
                      showStatus={!isOpenTab}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "Something went wrong";
  let message = "An unexpected error occurred while loading Refund Requests.";

  if (isRouteErrorResponse(error)) {
    if (error.status === 401) {
      title = "Sign in required";
      message = typeof error.data === "string" ? error.data : "Please select a user from the DevUI panel.";
    } else if (error.status === 403) {
      title = "Access denied";
      message = typeof error.data === "string" ? error.data : "Only admins can access this page.";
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
          <Link to="/">
            <Button>Go Home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
