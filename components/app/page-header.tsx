import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Encabezado de página: título condensado a la izquierda, acciones a la derecha. */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-7", className)}>
      <div className="grid min-w-0 gap-1">
        <h1 className="font-condensed text-[1.9rem] leading-[1.05] font-extrabold tracking-tight md:text-[2.4rem]">
          {title}
        </h1>
        {description ? (
          <p className="text-muted-foreground max-w-[60ch] text-[0.95rem]">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Estado vacío: dice qué hacer, no cómo se siente. */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="bg-card grid justify-items-start gap-2 rounded-2xl border border-dashed p-6 md:p-8">
      <p className="text-lg font-bold">{title}</p>
      {description ? <p className="text-muted-foreground max-w-[55ch]">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
