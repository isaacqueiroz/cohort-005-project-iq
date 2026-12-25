// PROTOTYPE A "Tab": a peer of the course itself; the editor gets its own tab.
import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import {
  Body,
  Composer,
  Deleted,
  Meta,
  OwnerActions,
  useAnnouncements,
  useParam,
} from "./shared";

function List({ owner, students }: { owner: boolean; students: number }) {
  const items = useAnnouncements();
  const [from] = useParam("from");
  const [editing, setEditing] = useState<number | null>(null);
  if (!items.length)
    return <p className="text-muted-foreground">No announcements yet.</p>;
  return (
    <div className="space-y-4">
      {items.map((a) => (
        <Card
          key={a.id}
          className={from === String(a.id) ? "ring-2 ring-primary" : ""}
        >
          <CardContent className="space-y-2">
            {editing === a.id ? (
              <Composer
                students={students}
                editing={a}
                onDone={() => setEditing(null)}
              />
            ) : (
              <>
                <h3 className="font-semibold">{a.title}</h3>
                <Meta a={a} />
                <Body text={a.body} />
                {owner && (
                  <OwnerActions a={a} onEdit={() => setEditing(a.id)} />
                )}
              </>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function CourseA({
  owner,
  students,
  children,
}: {
  owner: boolean;
  students: number;
  children: ReactNode;
}) {
  const count = useAnnouncements().length;
  const [params, setParams] = useSearchParams();
  const tab =
    params.get("tab") === "news" || params.has("from") ? "news" : "course";
  const writing = params.has("compose");
  const change = (next: "course" | "news", compose = false) =>
    setParams(
      (p) => {
        p.delete("from");
        p.delete("compose");
        if (next === "news") p.set("tab", "news");
        else p.delete("tab");
        if (compose) p.set("compose", "1");
        return p;
      },
      { preventScrollReset: true }
    );
  return (
    <Tabs value={tab} onValueChange={(v) => change(v as "course" | "news")}>
      <TabsList className="mb-6">
        <TabsTrigger value="course">Course</TabsTrigger>
        <TabsTrigger value="news">Announcements ({count})</TabsTrigger>
      </TabsList>
      <TabsContent value="course">{children}</TabsContent>
      <TabsContent value="news" className="max-w-2xl">
        <Deleted />
        {owner &&
          (writing ? (
            <Card className="mb-6">
              <CardContent>
                <h2 className="mb-3 text-lg font-semibold">New announcement</h2>
                <Composer students={students} onDone={() => change("news")} />
              </CardContent>
            </Card>
          ) : (
            <Button className="mb-6" onClick={() => change("news", true)}>
              New announcement
            </Button>
          ))}
        <List owner={owner} students={students} />
      </TabsContent>
    </Tabs>
  );
}

export function EditorTabA({ students }: { students: number }) {
  return (
    <div className="max-w-2xl space-y-6">
      <Card>
        <CardContent>
          <h2 className="mb-3 text-lg font-semibold">New announcement</h2>
          <Composer students={students} />
        </CardContent>
      </Card>
      <List owner students={students} />
    </div>
  );
}
