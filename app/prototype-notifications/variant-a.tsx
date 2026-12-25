// PROTOTYPE variant A, "Bell": inbox is a popover (full sheet on phones).
// Asks in a dialog right after an Enrollment. "Not now" allows one more ask.
import { useState } from "react";
import { Dialog, Popover } from "radix-ui";
import { Bell, Share, SquarePlus, X } from "lucide-react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import { KindIcon, SystemPrompt } from "./shared";
import { useProto, type Item } from "./store";
import type { VariantProps } from "./shell";

function List({ open }: { open: (i: Item) => void }) {
  const { items, unread, readAll, permission } = useProto();
  return (
    <div>
      <div className="flex items-center justify-between border-b px-4 py-2">
        <h2 className="font-semibold">Notifications</h2>
        <button className="text-xs text-muted-foreground underline disabled:opacity-40" disabled={!unread} onClick={readAll}>Mark all read</button>
      </div>
      {permission === "denied" && <p className="bg-muted px-4 py-2 text-xs">Phone alerts are blocked. Turn them on in your browser's site settings.</p>}
      {items.map((i) => (
        <button key={i.id} onClick={() => open(i)} className={cn("flex w-full gap-3 border-b px-4 py-3 text-left hover:bg-accent", i.unread && "bg-primary/5")}>
          <KindIcon kind={i.kind} />
          <span className="flex-1 text-sm">
            {i.kind === "announcement" && <span className="block text-xs text-muted-foreground">{i.course}</span>}
            {i.text}
            <span className="block text-xs text-muted-foreground">{i.when}</span>
          </span>
          {i.unread && <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />}
        </button>
      ))}
    </div>
  );
}

function BellMenu() {
  const { unread, read } = useProto();
  const [reading, setReading] = useState<Item | null>(null);
  return (
    <>
      <Popover.Root>
        <Popover.Trigger className="relative rounded-md p-2 hover:bg-accent" aria-label="Notifications">
          <Bell className="size-5" />
          {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread}</span>}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="start" className="z-40 max-h-[80vh] w-screen overflow-y-auto border bg-popover text-popover-foreground shadow-xl md:w-96 md:rounded-lg">
            <List open={(i) => { read(i.id); if (i.body) setReading(i); }} />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Dialog.Root open={!!reading} onOpenChange={() => setReading(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-1/3 z-50 w-[90vw] max-w-md -translate-x-1/2 rounded-xl border bg-background p-6">
            <p className="text-xs text-muted-foreground">{reading?.course}</p>
            <Dialog.Title className="text-lg font-semibold">{reading?.text}</Dialog.Title>
            <p className="mt-3 text-sm">{reading?.body}</p>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

function Ask() {
  const { moment, platform, setPlatform, permission, declined, notNow, closeMoment } = useProto();
  const [system, setSystem] = useState(false);
  const open = moment === "enrolled" && permission === "default" && declined < 2;
  if (system) return <SystemPrompt onDone={() => { setSystem(false); closeMoment(); }} />;
  if (!open) return null;
  const install = platform === "ios-safari";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:items-center">
      <div className="relative w-full max-w-sm rounded-xl border bg-background p-6">
        <button className="absolute right-3 top-3" onClick={notNow} aria-label="Close"><X className="size-4" /></button>
        <Bell className="mb-3 size-8 text-primary" />
        <h2 className="text-lg font-semibold">You're in. Want updates on your phone?</h2>
        <p className="mt-1 text-sm text-muted-foreground">Announcements from your Instructor and replies to your comments.</p>
        {install ? (
          <ol className="mt-4 space-y-3 text-sm">
            <li className="flex gap-2"><Share className="size-4" /> 1. Tap Share in Safari.</li>
            <li className="flex gap-2"><SquarePlus className="size-4" /> 2. Tap “Add to Home Screen”.</li>
            <li className="flex gap-2"><Bell className="size-4" /> 3. Open Cadence from the icon, sign in again, and allow notifications.</li>
          </ol>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={notNow}>Not now</Button>
          {install ? (
            <Button onClick={() => setPlatform("ios-app")}>(Simulate: opened from icon)</Button>
          ) : (
            <Button onClick={() => setSystem(true)}>Turn on notifications</Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function VariantA({ sidebar, children }: VariantProps) {
  return (
    <>
      {sidebar({ header: <BellMenu /> })}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b px-4 md:hidden">
          <span className="font-bold">Cadence</span>
          <BellMenu />
        </header>
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
      <Ask />
    </>
  );
}
