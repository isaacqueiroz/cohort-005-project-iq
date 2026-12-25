// PROTOTYPE B "Pinned on top": the latest sits above the course, no navigation.
// The Instructor posts from the same place Students read.
import { useState, type ReactNode } from "react";
import { Megaphone } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  Body,
  Composer,
  Deleted,
  Meta,
  OwnerActions,
  useAnnouncements,
  useParam,
} from "./shared";

export function CourseB({
  owner,
  students,
  children,
}: {
  owner: boolean;
  students: number;
  children: ReactNode;
}) {
  const items = useAnnouncements();
  const [from] = useParam("from");
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [writing, setWriting] = useState<number | "new" | null>(null);
  const target = items.find((a) => String(a.id) === from);
  const shown =
    all || (target && target !== items[0]) ? items : items.slice(0, 1);

  return (
    <>
      <Deleted />
      {(owner || items.length > 0) && (
        <section className="mb-8 rounded-lg border border-primary/30 bg-primary/5">
          <header className="flex items-center gap-2 px-4 py-2">
            <Megaphone className="size-4 text-primary" />
            <h2 className="flex-1 text-sm font-semibold">Announcements</h2>
            {owner && (
              <Button size="sm" onClick={() => setWriting("new")}>
                New
              </Button>
            )}
          </header>
          {writing === "new" && (
            <div className="border-t bg-background p-4">
              <Composer students={students} onDone={() => setWriting(null)} />
            </div>
          )}
          {shown.map((a) => {
            const expanded =
              open === a.id || target?.id === a.id || (a === items[0] && !all);
            return (
              <article
                key={a.id}
                className={`border-t px-4 py-3 ${target?.id === a.id ? "bg-primary/10" : ""}`}
              >
                {writing === a.id ? (
                  <Composer
                    students={students}
                    editing={a}
                    onDone={() => setWriting(null)}
                  />
                ) : (
                  <div className="space-y-2">
                    <button
                      className="flex w-full items-baseline justify-between gap-3 text-left"
                      onClick={() => setOpen(open === a.id ? null : a.id)}
                    >
                      <span className="font-medium">{a.title}</span>
                      <Meta a={a} />
                    </button>
                    {expanded && <Body text={a.body} />}
                    {owner && (
                      <OwnerActions a={a} onEdit={() => setWriting(a.id)} />
                    )}
                  </div>
                )}
              </article>
            );
          })}
          {items.length > 1 && (
            <button
              className="w-full border-t py-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setAll(!all)}
            >
              {all ? "Show only the latest" : `Show all ${items.length}`}
            </button>
          )}
        </section>
      )}
      {children}
    </>
  );
}
