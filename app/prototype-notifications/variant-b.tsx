// PROTOTYPE variant B, "Inbox page": a nav destination (bottom tabs on phones),
// grouped by course. Never interrupts: a setup checklist sits on top of the
// inbox until push is on or the Student hides it.
import { useState } from "react";
import { Link, NavLink } from "react-router";
import { Bell, BookOpen, Check, Inbox, LayoutDashboard } from "lucide-react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import { KindIcon, SystemPrompt } from "./shared";
import { useProto, type Item } from "./store";
import type { VariantProps } from "./shell";

function Step({ done, n, title, children }: { done: boolean; n: number; title: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border text-xs", done && "bg-primary text-primary-foreground")}>
        {done ? <Check className="size-3" /> : n}
      </span>
      <div className="flex-1 text-sm">
        <p className={cn("font-medium", done && "text-muted-foreground line-through")}>{title}</p>
        {!done && children}
      </div>
    </li>
  );
}

function Setup() {
  const { platform, setPlatform, permission, declined, notNow } = useProto();
  const [system, setSystem] = useState(false);
  const ios = platform === "ios-safari" || platform === "ios-app";
  if (permission === "granted" || declined > 0) return null;
  return (
    <section className="mb-6 rounded-xl border-2 border-primary/30 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Get these on your phone</h2>
        <button className="text-xs text-muted-foreground underline" onClick={notNow}>Hide</button>
      </div>
      <ol className="space-y-3">
        {ios && (
          <Step n={1} done={platform === "ios-app"} title="Add Cadence to your Home Screen">
            <p className="text-muted-foreground">In Safari, tap Share, then “Add to Home Screen”. Open the new icon and sign in again.</p>
            <Button size="sm" variant="outline" className="mt-2" onClick={() => setPlatform("ios-app")}>(Simulate: opened from icon)</Button>
          </Step>
        )}
        <Step n={ios ? 2 : 1} done={false} title="Allow notifications">
          {permission === "denied" ? (
            <p className="text-muted-foreground">Blocked. Allow Cadence in your {ios ? "iPhone's Settings › Notifications" : "browser's site settings"}.</p>
          ) : (
            <Button size="sm" className="mt-2" disabled={platform === "ios-safari"} onClick={() => setSystem(true)}>Allow</Button>
          )}
        </Step>
      </ol>
      {system && <SystemPrompt onDone={() => setSystem(false)} />}
    </section>
  );
}

function Page() {
  const { items, unread, read, readAll } = useProto();
  const [expanded, setExpanded] = useState<number | null>(null);
  const groups = new Map<string, Item[]>();
  for (const i of items) groups.set(i.course, [...(groups.get(i.course) ?? []), i]);
  return (
    <div className="mx-auto max-w-2xl p-4 md:p-8">
      <div className="mb-4 flex items-end justify-between">
        <h1 className="text-3xl font-bold">Notifications</h1>
        {unread > 0 && <Button size="sm" variant="ghost" onClick={readAll}>Mark all read</Button>}
      </div>
      <Setup />
      {[...groups].map(([course, list]) => (
        <section key={course} className="mb-6">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{course}</h2>
          <div className="divide-y rounded-xl border">
            {list.map((i) => (
              <button key={i.id} onClick={() => { read(i.id); setExpanded(expanded === i.id ? null : i.id); }}
                className={cn("flex w-full gap-3 border-l-4 border-l-transparent p-3 text-left", i.unread && "border-l-primary font-semibold")}>
                <KindIcon kind={i.kind} />
                <span className="flex-1 text-sm">
                  {i.text}
                  {expanded === i.id && i.body && <span className="mt-2 block font-normal">{i.body}</span>}
                </span>
                <span className="shrink-0 text-xs font-normal text-muted-foreground">{i.when}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function VariantB({ sidebar, children, inbox, setInbox }: VariantProps) {
  const { unread } = useProto();
  const badge = unread > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{unread}</span>;
  return (
    <>
      {sidebar({
        nav: (
          <button onClick={() => setInbox(true)} className={cn("flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium hover:bg-sidebar-accent", inbox && "bg-sidebar-accent")}>
            <Bell className="size-4" /> Notifications <span className="ml-auto">{badge}</span>
          </button>
        ),
      })}
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 overflow-y-auto">{inbox ? <Page /> : children}</main>
        <nav className="grid shrink-0 grid-cols-3 border-t text-xs md:hidden">
          <NavLink to="/courses" onClick={() => setInbox(false)} className="flex flex-col items-center py-2"><BookOpen className="size-5" />Courses</NavLink>
          <Link to="/dashboard" onClick={() => setInbox(false)} className="flex flex-col items-center py-2"><LayoutDashboard className="size-5" />Dashboard</Link>
          <button onClick={() => setInbox(true)} className={cn("relative flex flex-col items-center py-2", inbox && "text-primary")}>
            <Inbox className="size-5" />Inbox<span className="absolute right-6 top-0">{badge}</span>
          </button>
        </nav>
      </div>
    </>
  );
}
