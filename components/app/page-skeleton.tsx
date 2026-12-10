import { Skeleton } from "@/components/ui/skeleton";

/** Aviso para lectores de pantalla mientras llega la página. */
function LoadingLabel() {
  return <span className="sr-only">Cargando…</span>;
}

/** Título de página con la misma altura que PageHeader, para que nada salte al cargar. */
function TitleSkeleton() {
  return (
    <div className="grid gap-2">
      <Skeleton className="h-8 w-44 md:h-10 md:w-56" />
      <Skeleton className="h-4 w-64 max-w-full" />
    </div>
  );
}

/** Carga genérica: título y filas, para ventas, miembros, resumen y fichas. */
export function PageSkeleton() {
  return (
    <div className="grid gap-5" role="status" aria-busy="true">
      <LoadingLabel />
      <TitleSkeleton />
      <div className="grid gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

/** Carga del inventario: buscador, filtros y la cuadrícula de productos. */
export function InventorySkeleton() {
  return (
    <div className="grid gap-5" role="status" aria-busy="true">
      <LoadingLabel />
      <TitleSkeleton />
      <div className="grid gap-3">
        <Skeleton className="h-11 w-full rounded-xl" />
        <div className="flex gap-1.5 overflow-hidden">
          {[20, 24, 22, 28, 20].map((w, i) => (
            <Skeleton key={i} className="h-9 shrink-0 rounded-full" style={{ width: `${w * 4}px` }} />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Skeleton className="h-9 rounded-md sm:w-48" />
          <Skeleton className="h-9 rounded-md sm:w-44" />
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className="grid gap-2.5">
            <Skeleton className="aspect-[4/5] w-full rounded-xl" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </li>
        ))}
      </ul>
    </div>
  );
}
