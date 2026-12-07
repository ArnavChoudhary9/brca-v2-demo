"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Guard } from "@/components/shared/guard";
import { PageHeader } from "@/components/shared/page-header";
import { Missing } from "@/components/shared/missing";
import { ItemDetail } from "@/components/inventory/item-detail";
import { useDemo } from "@/store";

export default function ItemPage() {
  const { id } = useParams<{ id: string }>();
  const item = useDemo((s) => s.inventory.find((i) => i.id === id));
  return (
    <Guard action="inventory.admin" what="Inventory item">
      {!item ? (
        <Missing what="Item" href="/app/admin/inventory" back="the central store" />
      ) : (
        <>
          <Link href="/app/admin/inventory" className="text-sm text-muted-foreground hover:underline">
            ← Central store
          </Link>
          <PageHeader className="mt-2" eyebrow={`${item.category} · ${item.tagId}`} title={item.name} />
          <Card className="max-w-3xl">
            <CardContent className="pt-5">
              <ItemDetail item={item} perms={{ move: true, condition: true, writeoff: true }} />
            </CardContent>
          </Card>
        </>
      )}
    </Guard>
  );
}
