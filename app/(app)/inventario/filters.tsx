"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { NativeSelect } from "@/components/form-controls";
import { CATEGORIES, type ProductStatus } from "@/lib/constants";
import type { MemberRef } from "@/lib/types";
import { cn } from "@/lib/utils";

type Counts = Record<ProductStatus | "stock", number>;

const VIEWS: { value: keyof Counts; label: string }[] = [
  { value: "stock", label: "En stock" },
  { value: "disponible", label: "Disponibles" },
  { value: "apartado", label: "Apartados" },
  { value: "reparacion", label: "En reparación" },
  { value: "vendido", label: "Vendidos" },
];

export function InventoryFilters({ counts, members }: { counts: Counts; members: MemberRef[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const view = (params.get("ver") ?? "stock") as keyof Counts;

  function update(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    startTransition(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  }

  // Búsqueda mientras escribe, con una pausa corta.
  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    const t = setTimeout(() => update({ q: q.trim() || null }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando cambia el texto
  }, [q]);

  return (
    <div className="grid gap-3" aria-busy={pending}>
      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar modelo, color o IMEI"
          aria-label="Buscar en el inventario"
          className="border-input bg-card focus-visible:border-ring focus-visible:ring-ring/50 h-11 w-full rounded-xl border pr-10 pl-9 text-base outline-none focus-visible:ring-3 [&::-webkit-search-cancel-button]:hidden"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ("")}
            aria-label="Borrar búsqueda"
            className="text-muted-foreground absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Estado"
        className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0"
      >
        {VIEWS.map((v) => {
          const active = view === v.value;
          return (
            <button
              key={v.value}
              role="tab"
              aria-selected={active}
              onClick={() => update({ ver: v.value === "stock" ? null : v.value })}
              className={cn(
                "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap",
                active ? "bg-foreground text-background border-foreground" : "bg-card text-foreground",
              )}
            >
              {v.label}
              <span className={cn("tabular-nums", active ? "text-background/70" : "text-muted-foreground")}>
                {counts[v.value]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <NativeSelect
          aria-label="Quién lo tiene"
          value={params.get("poseedor") ?? ""}
          onChange={(e) => update({ poseedor: e.target.value || null })}
          className="h-9 sm:w-48"
        >
          <option value="">Poseedor</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Categoría"
          value={params.get("categoria") ?? ""}
          onChange={(e) => update({ categoria: e.target.value || null })}
          className="h-9 sm:w-44"
        >
          <option value="">Categoría</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </NativeSelect>
      </div>
    </div>
  );
}
