"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Missing } from "@/components/shared/missing";
import { ClubChip } from "@/components/shared/club-chip";
import { DateIST } from "@/components/shared/date-ist";
import { Markdown } from "@/components/shared/markdown";
import { UserAvatar } from "@/components/shared/user-avatar";
import { PageSkeleton } from "@/components/shared/skeletons";
import { useDemoQuery } from "@/lib/fakeApi";
import { useDemo } from "@/store";

export default function AnnouncementPage() {
  const { id } = useParams<{ id: string }>();
  const { data: a, isLoading } = useDemoQuery(["announcement", id], (s) => s.announcements.find((x) => x.id === id));
  const author = useDemo((s) => s.users.find((u) => u.id === a?.authorId));
  if (isLoading) return <PageSkeleton />;
  if (!a) return <Missing what="Announcement" href="/announcements" back="announcements" />;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/announcements" className="text-sm text-muted-foreground hover:underline">
        ← Announcements
      </Link>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {a.clubId ? <ClubChip clubId={a.clubId} /> : <span className="font-semibold text-foreground">BRCA</span>}
        <DateIST iso={a.at} />
      </div>
      <h1 className="font-serif text-3xl leading-tight font-semibold sm:text-4xl">{a.title}</h1>
      <Card>
        <CardContent className="pt-5">
          <Markdown className="text-base">{a.body}</Markdown>
        </CardContent>
      </Card>
      {author && (
        <div className="flex items-center gap-3">
          <UserAvatar name={author.name} role={author.role} />
          <div>
            <p className="text-sm font-medium">{author.name}</p>
            <p className="text-xs text-muted-foreground">{author.title}</p>
          </div>
        </div>
      )}
    </div>
  );
}
