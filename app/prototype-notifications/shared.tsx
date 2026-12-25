// PROTOTYPE (throwaway). Only what every variant gets from the platform itself.
import { Bell, CircleCheck, GraduationCap, Megaphone, MessageSquare, Clock } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useProto, type Kind } from "./store";

const ICONS = { announcement: Megaphone, enrollment: GraduationCap, milestone: CircleCheck, reply: MessageSquare, reminder: Clock };

export function KindIcon({ kind, className }: { kind: Kind; className?: string }) {
  const Icon = ICONS[kind] ?? Bell;
  return <Icon className={className ?? "size-4 shrink-0 text-muted-foreground"} />;
}

/** Stands in for the browser's own prompt, which we cannot design. */
export function SystemPrompt({ onDone }: { onDone: () => void }) {
  const { setPermission } = useProto();
  const answer = (p: "granted" | "denied") => {
    setPermission(p);
    onDone();
  };
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/30 p-4 pt-16">
      <div className="w-80 rounded-xl border bg-popover p-4 text-sm shadow-2xl">
        <p className="text-xs uppercase text-muted-foreground">Simulated system prompt</p>
        <p className="my-3 font-medium">“Cadence” would like to send you notifications</p>
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => answer("denied")}>Block</Button>
          <Button size="sm" onClick={() => answer("granted")}>Allow</Button>
        </div>
      </div>
    </div>
  );
}
