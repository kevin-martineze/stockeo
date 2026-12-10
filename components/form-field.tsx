import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Etiqueta + control + ayuda/error. El control debe llevar id={name}. */
export function FormField({
  name,
  label,
  hint,
  errors,
  className,
  children,
}: {
  name: string;
  label: string;
  hint?: ReactNode;
  errors?: string[];
  className?: string;
  children: ReactNode;
}) {
  const error = errors?.[0];
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={name} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="text-destructive text-sm">
          {error}
        </p>
      ) : hint ? (
        <p className="text-muted-foreground text-sm">{hint}</p>
      ) : null}
    </div>
  );
}

export function FormMessage({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-sm">
      {message}
    </p>
  );
}
