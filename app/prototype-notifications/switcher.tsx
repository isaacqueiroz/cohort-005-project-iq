// PROTOTYPE (throwaway): variant switcher plus the controls that fake the world.
import { useEffect, useState } from "react";
import { useProto, type Moment, type Platform } from "./store";

const MOMENTS: [Moment, string][] = [["enrolled", "Enrolls"], ["commented", "Posts comment"], ["module", "Finishes module"]];
const PLATFORMS: [Platform, string][] = [["desktop", "Desktop"], ["android", "Android"], ["ios-safari", "iPhone Safari"], ["ios-app", "iPhone installed"]];

export function Switcher({ keys, names, current, onChange }: { keys: string[]; names: string[]; current: number; onChange: (key: string) => void }) {
  const proto = useProto();
  const [open, setOpen] = useState(true);
  const go = (d: number) => onChange(keys[(current + d + keys.length) % keys.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName))) return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const chip = "rounded border border-zinc-600 px-2 py-1 hover:bg-zinc-700";
  return (
    // pointer-events-auto and stopPropagation keep it usable over open dialogs
    <div onPointerDown={(e) => e.stopPropagation()} className="pointer-events-auto fixed top-1 left-1/2 z-[80] w-max max-w-[95vw] -translate-x-1/2 rounded-2xl bg-zinc-900 p-2 text-xs text-white shadow-2xl md:top-auto md:bottom-3">
      <div className="flex items-center justify-center gap-3">
        <button className={chip} onClick={() => go(-1)}>←</button>
        <b>{keys[current]} ({names[current]})</b>
        <button className={chip} onClick={() => go(1)}>→</button>
        <button className={chip} onClick={() => setOpen(!open)}>{open ? "Hide" : "Sim"}</button>
      </div>
      {open && (
        <div className="mt-2 space-y-1">
          <div className="flex flex-wrap justify-center gap-1">
            {MOMENTS.map(([m, label]) => <button key={m} className={chip} onClick={() => proto.happen(m)}>{label}</button>)}
            <button className={chip} onClick={proto.arrive}>New arrives</button>
            <button className={chip} onClick={proto.reset}>Reset</button>
          </div>
          <div className="flex flex-wrap justify-center gap-1">
            {PLATFORMS.map(([p, label]) => (
              <button key={p} className={`${chip} ${proto.platform === p ? "bg-white text-black hover:bg-white" : ""}`} onClick={() => proto.setPlatform(p)}>{label}</button>
            ))}
          </div>
          <p className="text-center text-zinc-400">push: {proto.permission} · unread: {proto.unread} · declined: {proto.declined}</p>
        </div>
      )}
    </div>
  );
}
