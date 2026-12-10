import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateProductAction } from "@/actions/products";
import { PageHeader } from "@/components/app/page-header";
import { ProductForm } from "@/components/product/product-form";
import { listActiveMembers } from "@/lib/server/members";
import { getProduct } from "@/lib/server/products";
import { requireUser } from "@/lib/server/session";
import { productTitle } from "@/lib/types";

export const metadata: Metadata = { title: "Editar producto" };

export default async function EditProductPage({ params }: PageProps<"/productos/[id]/editar">) {
  const user = await requireUser();
  const { id } = await params;
  const [product, members] = await Promise.all([getProduct(id), listActiveMembers()]);
  if (!product) notFound();

  // Si el dueño o el poseedor ya no está activo, igual debe aparecer en el select.
  for (const m of [product.owner, product.holder]) {
    if (m.id && !members.some((x) => x.id === m.id)) members.push(m);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/productos/${id}`} className="text-muted-foreground hover:text-foreground text-sm">
        Volver a la ficha
      </Link>
      <PageHeader title={`Editar ${productTitle(product)}`} className="mt-2" />
      <ProductForm
        action={updateProductAction.bind(null, id)}
        product={product}
        members={members}
        currentUserId={user.id}
      />
    </div>
  );
}
