// PROTOTYPE C "Own page": a row in the course card leads to a separate timeline.
// The Instructor writes in a dialog, with a push preview, from any editor tab.
import { useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight, Megaphone } from "lucide-react";
import { Dialog } from "radix-ui";
import { useSearchParams } from "react-router";
import { Button } from "~/components/ui/button";
import {
  Body,
  Composer,
  Deleted,
  Meta,
  OwnerActions,
  useAnnouncements,
  useParam,
  type Announcement,
} from "./shared";

function WriteDialog({
  students,
  courseTitle,
  editing,
  open,
  onClose,
}: {
  students: number;
  courseTitle: string;
  editing?: Announcement;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-[70] max-h-[90vh] overflow-y-auto rounded-t-2xl border bg-background p-5 md:inset-auto md:top-1/2 md:left-1/2 md:w-[32rem] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl"
        >
          <Dialog.Title className="mb-3 text-lg font-semibold">
            {editing ? "Edit announcement" : "New announcement"}
          </Dialog.Title>
          <Composer
            students={students}
            editing={editing}
            preview={courseTitle}
            onDone={onClose}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function EditorButtonC({
  students,
  courseTitle,
}: {
  students: number;
  courseTitle: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button className="mt-4" variant="outline" onClick={() => setOpen(true)}>
        <Megaphone className="mr-2 size-4" />
        New announcement
      </Button>
      <WriteDialog
        students={students}
        courseTitle={courseTitle}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

export function CardRowC() {
  const items = useAnnouncements();
  const [, setView] = useParam("view");
  return (
    <button
      className="flex w-full items-center gap-3 rounded-lg border p-3 text-left hover:bg-muted"
      onClick={() => setView("announcements")}
    >
      <Megaphone className="size-4 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">
          Announcements ({items.length})
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {items[0]?.title ?? "None yet"}
        </span>
      </span>
      <ChevronRight className="size-4" />
    </button>
  );
}

export function CourseC({
  owner,
  students,
  courseTitle,
  children,
}: {
  owner: boolean;
  students: number;
  courseTitle: string;
  children: ReactNode;
}) {
  const items = useAnnouncements();
  const [params, setParams] = useSearchParams();
  const view = params.get("view");
  const from = params.get("from");
  // one navigation that clears both params
  const close = () => setParams((p) => (p.delete("view"), p.delete("from"), p));
  const [writing, setWriting] = useState<Announcement | "new" | null>(null);
  if (view !== "announcements" && !from) return <>{children}</>;
  return (
    <div className="mx-auto max-w-2xl">
      <button
        className="mb-4 flex items-center gap-1 text-sm text-muted-foreground"
        onClick={close}
      >
        <ArrowLeft className="size-4" /> Back to course
      </button>
      <div className="mb-6 flex items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">Announcements</h2>
        {owner && (
          <Button size="sm" onClick={() => setWriting("new")}>
            New
          </Button>
        )}
      </div>
      <Deleted />
      {!items.length && (
        <p className="text-muted-foreground">No announcements yet.</p>
      )}
      <ol className="space-y-8 border-l pl-5">
        {items.map((a) => (
          <li
            key={a.id}
            className={`relative space-y-2 ${from === String(a.id) ? "rounded-r-lg bg-primary/10 p-3" : ""}`}
          >
            <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full bg-primary" />
            <Meta a={a} />
            <h3 className="text-lg font-semibold">{a.title}</h3>
            <Body text={a.body} />
            {owner && <OwnerActions a={a} onEdit={() => setWriting(a)} />}
          </li>
        ))}
      </ol>
      {writing && (
        <WriteDialog
          students={students}
          courseTitle={courseTitle}
          editing={writing === "new" ? undefined : writing}
          open
          onClose={() => setWriting(null)}
        />
      )}
    </div>
  );
}
