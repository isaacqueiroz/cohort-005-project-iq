// PROTOTYPE (throwaway) for "Inbox and push opt-in experience" (issue #8).
// Three variants on the existing app shell, switchable via ?variant=A|B|C.
// Everything is in memory: nothing is saved, no real push is sent.
import { createContext, useContext, useState } from "react";

export type Platform = "desktop" | "android" | "ios-safari" | "ios-app";
export type Permission = "default" | "granted" | "denied";
export type Moment = "enrolled" | "module" | "commented" | "inbox";
export type Kind = "announcement" | "enrollment" | "milestone" | "reply" | "reminder";

export interface Item {
  id: number;
  kind: Kind;
  course: string;
  text: string;
  when: string;
  unread: boolean;
  body?: string; // Announcements only
}

const COURSE = "Introduction to TypeScript";
const OTHER = "React from Scratch";

const START: Item[] = [
  { id: 1, kind: "announcement", course: COURSE, text: "Live Q&A this Thursday", when: "5 min ago", unread: true,
    body: "I'm running a live Q&A on Thursday at 18:00 UTC. Bring your questions about generics. Link: https://example.com/qa" },
  { id: 2, kind: "reply", course: COURSE, text: "Sarah Chen (Instructor) replied to your comment on Union Types: “Good catch, you want a type guard here…”", when: "1 h ago", unread: true },
  { id: 3, kind: "milestone", course: COURSE, text: `You finished Basic Types in ${COURSE}.`, when: "Yesterday", unread: false },
  { id: 4, kind: "reminder", course: OTHER, text: `Pick up where you left off in ${OTHER}.`, when: "3 days ago", unread: false },
  { id: 5, kind: "enrollment", course: OTHER, text: `You're enrolled in ${OTHER}. Start your first lesson.`, when: "2 weeks ago", unread: false },
];

const ARRIVALS: Omit<Item, "id" | "when" | "unread">[] = [
  { kind: "reply", course: COURSE, text: "Alex Rivera also replied on Union Types: “Same question here.”" },
  { kind: "announcement", course: OTHER, text: "New lesson on hooks", body: "A new lesson on custom hooks is up in module 3." },
];

function useProtoState() {
  const [items, setItems] = useState(START);
  const [platform, setPlatformRaw] = useState<Platform>("desktop");
  const [permission, setPermission] = useState<Permission>("default");
  const [moment, setMoment] = useState<Moment | null>(null);
  const [arrived, setArrived] = useState<Item | null>(null);
  const [declined, setDeclined] = useState(0);

  const add = (item: Omit<Item, "id" | "when" | "unread">) => {
    const next = { ...item, id: Date.now(), when: "Just now", unread: true };
    setItems((all) => [next, ...all]);
    setArrived(next);
  };

  return {
    items,
    unread: items.filter((i) => i.unread).length,
    platform,
    permission,
    moment,
    arrived,
    declined,
    setPermission,
    setPlatform(p: Platform) {
      setPlatformRaw(p);
      setPermission("default");
    },
    read(id: number) {
      setItems((all) => all.map((i) => (i.id === id ? { ...i, unread: false } : i)));
    },
    readAll() {
      setItems((all) => all.map((i) => ({ ...i, unread: false })));
    },
    arrive() {
      add(ARRIVALS[items.length % ARRIVALS.length]);
    },
    happen(m: Moment) {
      setMoment(m);
      if (m === "enrolled") add({ kind: "enrollment", course: COURSE, text: `You're enrolled in ${COURSE}. Start your first lesson.` });
      if (m === "module") add({ kind: "milestone", course: COURSE, text: `You finished Generics in ${COURSE}.` });
    },
    closeMoment() {
      setMoment(null);
    },
    notNow() {
      setDeclined((n) => n + 1);
      setMoment(null);
    },
    reset() {
      setItems(START);
      setPermission("default");
      setMoment(null);
      setArrived(null);
      setDeclined(0);
    },
  };
}

type Proto = ReturnType<typeof useProtoState>;
const Ctx = createContext<Proto | null>(null);

export function ProtoProvider({ children }: { children: React.ReactNode }) {
  return <Ctx.Provider value={useProtoState()}>{children}</Ctx.Provider>;
}

export function useProto() {
  const value = useContext(Ctx);
  if (!value) throw new Error("useProto needs ProtoProvider");
  return value;
}
