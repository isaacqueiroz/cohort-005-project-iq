// PROTOTYPE (throwaway, #11): where does a course's Announcements section sit?
// Three variants via ?variant=A|B|C on the course page and the course editor.
// Everything is in memory: a reload resets it, switching user does not.
import { useState, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";

export type Announcement = {
  id: number;
  title: string;
  body: string;
  date: string;
  edited: boolean;
};

let items: Announcement[] = [
  {
    id: 3,
    title: "Live Q&A this Thursday",
    body: "We meet at 18:00. Bring your questions about generics.\n\nJoin here: https://example.com/live\n\nThe recording will be posted afterwards.",
    date: "Today",
    edited: false,
  },
  {
    id: 2,
    title: "Module 3 has two new lessons",
    body: "I added lessons on narrowing and on discriminated unions. If you already completed the module, your completion stands.",
    date: "18 Dec",
    edited: true,
  },
  {
    id: 1,
    title: "Welcome to the course",
    body: "Start with Module 1. Questions belong in the lesson comments, where I answer them.",
    date: "2 Nov",
    edited: false,
  },
];
let nextId = 4;
const listeners = new Set<() => void>();
function set(next: Announcement[]) {
  items = next;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => (
  listeners.add(l),
  () => void listeners.delete(l)
);

export const useAnnouncements = () =>
  useSyncExternalStore(
    subscribe,
    () => items,
    () => items
  );
export const post = (title: string, body: string) =>
  set([
    { id: nextId++, title, body, date: "Just now", edited: false },
    ...items,
  ]);
export const edit = (id: number, title: string, body: string) =>
  set(
    items.map((a) => (a.id === id ? { ...a, title, body, edited: true } : a))
  );
export const remove = (id: number) => set(items.filter((a) => a.id !== id));

/** ?from=<id> stands for "the Student tapped this Announcement's Notification". */
export function useParam(name: string) {
  const [params, setParams] = useSearchParams();
  const update = (value: string | null) =>
    setParams(
      (p) => (value === null ? p.delete(name) : p.set(name, value), p),
      { preventScrollReset: true }
    );
  return [params.get(name), update] as const;
}

export function Body({ text }: { text: string }) {
  return (
    <p className="text-sm whitespace-pre-wrap break-words">
      {text.split(/(https?:\/\/\S+)/).map((part, i) =>
        part.startsWith("http") ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noreferrer"
            className="text-primary underline"
          >
            {part}
          </a>
        ) : (
          part
        )
      )}
    </p>
  );
}

export const Meta = ({ a }: { a: Announcement }) => (
  <span className="text-xs text-muted-foreground">
    {a.date}
    {a.edited && " · edited"}
  </span>
);

export function Deleted() {
  const [from, setFrom] = useParam("from");
  if (from !== "gone") return null;
  return (
    <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
      This Announcement was deleted.
      <button className="underline" onClick={() => setFrom(null)}>
        Dismiss
      </button>
    </div>
  );
}

export function Composer({
  students,
  editing,
  onDone,
  preview,
}: {
  students: number;
  editing?: Announcement;
  onDone?: () => void;
  preview?: string;
}) {
  const [title, setTitle] = useState(editing?.title ?? "");
  const [body, setBody] = useState(editing?.body ?? "");
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (editing) edit(editing.id, title, body);
        else post(title, body);
        setTitle("");
        setBody("");
        onDone?.();
      }}
    >
      <Input
        required
        maxLength={100}
        placeholder="Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <Textarea
        required
        maxLength={1000}
        rows={5}
        placeholder="Plain text. Web addresses become links."
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <div className="text-right text-xs text-muted-foreground">
        {title.length}/100 · {body.length}/1000
      </div>
      {preview && !editing && (
        <div className="rounded-xl bg-muted p-3 text-sm">
          <div className="text-xs text-muted-foreground">
            Push preview · Cadence
          </div>
          <div className="font-medium">{preview}</div>
          <div>{title || "Your title"}</div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {editing
            ? "Saving marks it edited. Nobody is notified again."
            : `Notifies ${students} enrolled Students.`}
        </span>
        <div className="flex gap-2">
          {onDone && (
            <Button type="button" variant="ghost" size="sm" onClick={onDone}>
              Cancel
            </Button>
          )}
          <Button size="sm">{editing ? "Save" : "Post"}</Button>
        </div>
      </div>
    </form>
  );
}

export function OwnerActions({
  a,
  onEdit,
}: {
  a: Announcement;
  onEdit: () => void;
}) {
  return (
    <div className="flex gap-3 text-xs text-muted-foreground">
      <button className="hover:text-foreground" onClick={onEdit}>
        Edit
      </button>
      <button
        className="hover:text-destructive"
        onClick={() =>
          confirm("Delete? It also leaves every Student's inbox.") &&
          remove(a.id)
        }
      >
        Delete
      </button>
    </div>
  );
}
