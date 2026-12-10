"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { NativeSelect } from "@/components/form-controls";
import type { MemberRef } from "@/lib/types";

const ALL = "todos";

/** Filtra las ventas por quien vendió. Conserva el mes elegido. */
export function SellerFilter({
  members,
  value,
  month,
}: {
  members: MemberRef[];
  value: string | null;
  /** "2026-12", o null si es el mes en curso */
  month: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function select(next: string) {
    const params = new URLSearchParams();
    if (month) params.set("mes", month);
    if (next !== ALL) params.set("por", next);
    const query = params.toString();
    startTransition(() => router.push(query ? `/ventas?${query}` : "/ventas"));
  }

  return (
    <NativeSelect
      aria-label="Quién vendió"
      aria-busy={pending || undefined}
      value={value ?? ALL}
      onChange={(e) => select(e.target.value)}
      className="min-w-44 aria-busy:opacity-60"
    >
      <option value={ALL}>Todos los vendedores</option>
      {members.map((m) => (
        <option key={m.id} value={m.id}>
          Vendió {m.name}
        </option>
      ))}
    </NativeSelect>
  );
}
