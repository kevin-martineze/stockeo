import type { Metadata } from "next";
import { createProductAction } from "@/actions/products";
import { PageHeader } from "@/components/app/page-header";
import { ProductForm } from "@/components/product/product-form";
import { listActiveMembers } from "@/lib/server/members";
import { requireUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "Agregar producto" };

export default async function NewProductPage() {
  const user = await requireUser();
  const members = await listActiveMembers();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Agregar producto" description="Solo el modelo y el precio son obligatorios." />
      <ProductForm action={createProductAction} members={members} currentUserId={user.id} />
    </div>
  );
}
