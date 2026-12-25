// PROTOTYPE (throwaway, #11): the slots the real pages mount, plus the switcher.
import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { useAnnouncements } from "./shared";
import { CourseA } from "./variant-a";
import { CourseB } from "./variant-b";
import { CardRowC, CourseC } from "./variant-c";

export { EditorTabA } from "./variant-a";
export { EditorButtonC } from "./variant-c";

const KEYS = ["A", "B", "C"];
const NAMES = ["Tab", "Pinned on top", "Own page"];

export function useVariant() {
  const [params] = useSearchParams();
  return KEYS.includes(params.get("variant") ?? "")
    ? params.get("variant")!
    : "A";
}

export function CourseSlot(props: {
  canRead: boolean;
  owner: boolean;
  students: number;
  courseTitle: string;
  children: ReactNode;
}) {
  const variant = useVariant();
  if (!props.canRead) return <>{props.children}</>;
  if (variant === "B") return <CourseB {...props} />;
  if (variant === "C") return <CourseC {...props} />;
  return <CourseA {...props} />;
}

export function CardRowSlot() {
  return useVariant() === "C" ? <CardRowC /> : null;
}

export function Switcher() {
  const variant = useVariant();
  const [params, setParams] = useSearchParams();
  const items = useAnnouncements();
  const index = KEYS.indexOf(variant);

  const change = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes))
      v === null ? next.delete(k) : next.set(k, v);
    setParams(next, { preventScrollReset: true });
  };
  const go = (d: number) =>
    change({ variant: KEYS[(index + d + 3) % 3], from: null, view: null });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t.isContentEditable ||
          /INPUT|TEXTAREA|SELECT/.test(t.tagName) ||
          t.role === "tab")
      )
        return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!import.meta.env.DEV) return null;
  const chip = "rounded border border-zinc-600 px-2 py-1 hover:bg-zinc-700";
  return (
    <div className="fixed bottom-3 left-1/2 z-50 w-max max-w-[95vw] -translate-x-1/2 space-y-1 rounded-2xl bg-zinc-900 p-2 text-xs text-white shadow-2xl">
      <div className="flex items-center justify-center gap-3">
        <button className={chip} onClick={() => go(-1)}>
          ←
        </button>
        <b>
          {variant} ({NAMES[index]})
        </b>
        <button className={chip} onClick={() => go(1)}>
          →
        </button>
      </div>
      <div className="flex justify-center gap-1">
        <button
          className={chip}
          onClick={() => change({ from: String(items.at(-1)?.id ?? "gone") })}
        >
          Tap old Notification
        </button>
        <button className={chip} onClick={() => change({ from: "gone" })}>
          Tap deleted one
        </button>
      </div>
    </div>
  );
}
