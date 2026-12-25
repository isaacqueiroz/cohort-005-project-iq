// PROTOTYPE variant C, "Moments": no counts, just a dot; a drawer with
// Unread / All; arrivals pop up as cards. Asks only when the Student has just
// done something push would serve (posted a comment, finished a module).
import { useEffect, useState } from "react";
import { Dialog } from "radix-ui";
import { ArrowDown, Bell, Share, SquarePlus } from "lucide-react";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import { KindIcon, SystemPrompt } from "./shared";
import { useProto } from "./store";
import type { VariantProps } from "./shell";

function Drawer() {
  const { items, unread, read, readAll, permission } = useProto();
  const [tab, setTab] = useState<"unread" | "all">("unread");
  const shown = tab === "unread" ? items.filter((i) => i.unread) : items;
  return (
    <Dialog.Root>
      <Dialog.Trigger className="relative rounded-md p-2 hover:bg-accent" aria-label="Notifications">
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-primary" />}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-40 flex max-h-[85vh] flex-col rounded-t-2xl border bg-background md:inset-y-0 md:left-auto md:max-h-none md:w-96 md:rounded-none">
          <div className="p-4">
            <Dialog.Title className="text-lg font-semibold">What's new</Dialog.Title>
            <div className="mt-2 flex gap-2 text-sm">
              {(["unread", "all"] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)} className={cn("rounded-full px-3 py-1 capitalize", tab === t ? "bg-primary text-primary-foreground" : "bg-muted")}>{t}</button>
              ))}
              {unread > 0 && <button className="ml-auto text-xs underline" onClick={readAll}>Clear all</button>}
            </div>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-4 pt-0">
            {shown.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">You're all caught up.</p>}
            {shown.map((i) => (
              <button key={i.id} onClick={() => read(i.id)} className="block w-full rounded-xl border p-3 text-left">
                <span className="mb-1 flex items-center gap-2 text-xs text-muted-foreground"><KindIcon kind={i.kind} />{i.course} · {i.when}</span>
                <span className="text-sm font-medium">{i.text}</span>
                {i.body && <span className="mt-1 block text-sm">{i.body}</span>}
              </button>
            ))}
          </div>
          {permission !== "granted" && (
            <p className="border-t p-3 text-xs text-muted-foreground">Phone alerts are off. {permission === "denied" ? "Unblock Cadence in your settings." : "You will be asked next time you comment or finish a module."}</p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ArrivalCard() {
  const { arrived, read } = useProto();
  const [hidden, setHidden] = useState<number | null>(null);
  useEffect(() => {
    if (!arrived) return;
    const timer = setTimeout(() => setHidden(arrived.id), 5000);
    return () => clearTimeout(timer);
  }, [arrived]);
  if (!arrived || hidden === arrived.id) return null;
  return (
    <button onClick={() => { read(arrived.id); setHidden(arrived.id); }} className="fixed inset-x-3 top-3 z-30 flex gap-3 rounded-xl border bg-popover p-3 text-left text-sm shadow-xl md:left-auto md:w-80">
      <KindIcon kind={arrived.kind} />{arrived.text}
    </button>
  );
}

const PITCH = {
  commented: "Want to know when someone replies?",
  module: "Nice work. Want to hear what's next?",
};

function Ask() {
  const { moment, platform, setPlatform, permission, notNow, closeMoment } = useProto();
  const [walk, setWalk] = useState(0);
  const [system, setSystem] = useState(false);
  if (system) return <SystemPrompt onDone={() => { setSystem(false); closeMoment(); }} />;
  if ((moment !== "commented" && moment !== "module") || permission !== "default") return null;

  if (walk > 0) {
    const steps = [
      { icon: <Share className="size-10" />, text: "Tap the Share button below." },
      { icon: <SquarePlus className="size-10" />, text: "Choose “Add to Home Screen”." },
      { icon: <Bell className="size-10" />, text: "Open Cadence from your Home Screen and sign in once more." },
    ];
    const step = steps[walk - 1];
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-end gap-4 bg-black/80 p-8 text-center text-white">
        {step.icon}
        <p className="text-xl font-semibold">{step.text}</p>
        <p className="text-sm opacity-70">Step {walk} of 3</p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => { setWalk(0); notNow(); }}>Later</Button>
          <Button onClick={() => { if (walk < 3) setWalk(walk + 1); else { setWalk(0); setPlatform("ios-app"); } }}>{walk < 3 ? "Next" : "(Simulate: opened from icon)"}</Button>
        </div>
        <ArrowDown className="size-8 animate-bounce" />
      </div>
    );
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t bg-background p-4 shadow-2xl md:left-56">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-3">
        <p className="flex-1 text-sm font-medium">{PITCH[moment]}</p>
        <Button size="sm" variant="ghost" onClick={notNow}>No thanks</Button>
        <Button size="sm" onClick={() => (platform === "ios-safari" ? setWalk(1) : setSystem(true))}>Notify me</Button>
      </div>
    </div>
  );
}

export function VariantC({ sidebar, children }: VariantProps) {
  return (
    <>
      {sidebar({ header: <Drawer /> })}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b px-4 md:hidden">
          <span className="font-bold">Cadence</span>
          <Drawer />
        </header>
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
      <ArrivalCard />
      <Ask />
    </>
  );
}
