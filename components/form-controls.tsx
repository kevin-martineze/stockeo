"use client";

import { ChevronDown } from "lucide-react";
import { startTransition, useActionState, useRef, type ComponentProps, type FormEvent } from "react";
import { formatPriceTyping, formatThousands } from "@/lib/format";
import type { ActionState } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Igual que useActionState, pero envía con onSubmit para que React NO limpie el formulario
 * cuando el servidor devuelve errores de validación.
 */
export function useFormAction(action: (prev: ActionState, fd: FormData) => Promise<ActionState>) {
  const [state, dispatch, pending] = useActionState(action, null);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
  return [state, onSubmit, pending] as const;
}

/** Select nativo: en el celular abre la rueda del sistema, que es más rápida que un popover. */
export function NativeSelect({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        className={cn(
          "border-input bg-card h-10 w-full appearance-none rounded-lg border pr-9 pl-3 text-base outline-none md:text-sm",
          "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 aria-invalid:border-destructive",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
        aria-hidden
      />
    </div>
  );
}

/** Campo de pesos: pone los puntos de miles mientras se escribe (3.200.000). */
export function MoneyInput({
  className,
  defaultValue,
  onChange,
  ...props
}: Omit<ComponentProps<"input">, "defaultValue"> & { defaultValue?: number | null }) {
  const initial = defaultValue ? formatThousands(defaultValue) : "";
  const last = useRef(initial);
  return (
    <div className="relative">
      <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base md:text-sm">
        $
      </span>
      <input
        inputMode="numeric"
        autoComplete="off"
        defaultValue={initial}
        onChange={(e) => {
          const el = e.currentTarget;
          const next = formatPriceTyping(el.value, el.selectionStart ?? el.value.length, last.current);
          last.current = next.value;
          if (next.value !== el.value) el.value = next.value;
          if (document.activeElement === el) el.setSelectionRange(next.caret, next.caret);
          onChange?.(e);
        }}
        className={cn(
          "border-input bg-card h-10 w-full min-w-0 rounded-lg border pr-3 pl-7 text-base tabular-nums outline-none md:text-sm",
          "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 aria-invalid:border-destructive",
          className,
        )}
        {...props}
      />
    </div>
  );
}

/** Sí / No / Sin revisar, con radios nativos (se envían en el formulario). */
export function TriState({
  name,
  label,
  defaultValue,
}: {
  name: string;
  label: string;
  defaultValue?: boolean | null;
}) {
  const current = defaultValue === true ? "si" : defaultValue === false ? "no" : "";
  const options = [
    { value: "si", label: "Sí" },
    { value: "no", label: "No" },
    { value: "", label: "Sin revisar" },
  ];
  return (
    <fieldset className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-1.5">
      <legend className="sr-only">{label}</legend>
      <span aria-hidden className="text-sm font-medium">
        {label}
      </span>
      <div className="bg-muted inline-flex rounded-lg p-0.5">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "text-muted-foreground cursor-pointer rounded-md px-2.5 py-1 text-[0.8rem] font-medium",
              "has-[:checked]:bg-card has-[:checked]:text-foreground has-[:checked]:font-semibold",
              "has-[:focus-visible]:outline-ring has-[:focus-visible]:outline-2",
            )}
          >
            <input type="radio" name={name} value={o.value} defaultChecked={current === o.value} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
