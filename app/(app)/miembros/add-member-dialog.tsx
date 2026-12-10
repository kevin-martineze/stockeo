"use client";

import { UserPlus } from "lucide-react";
import { useState } from "react";
import { createMemberAction } from "@/actions/members";
import { FormField, FormMessage } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { fieldA11y, useMemberAction } from "./use-member-action";

const ROLES = [
  { value: "user", label: "Miembro", hint: "Agrega, vende y mueve productos" },
  { value: "admin", label: "Admin", hint: "Además maneja las cuentas" },
] as const;

export function AddMemberDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden />
          Agregar miembro
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md"
      >
        <AddMemberForm onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AddMemberForm({ onDone }: { onDone: () => void }) {
  const { state, pending, onSubmit } = useMemberAction(createMemberAction, "Miembro agregado", onDone);
  const errors = state?.fieldErrors;

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <DialogHeader>
        <DialogTitle className="text-lg font-bold">Agregar miembro</DialogTitle>
        <DialogDescription>
          Crea la cuenta y mándale su usuario y contraseña por WhatsApp.
        </DialogDescription>
      </DialogHeader>

      <FormField name="name" label="Nombre" errors={errors?.name}>
        <Input id="name" name="name" autoComplete="off" required {...fieldA11y("name", errors?.name)} />
      </FormField>
      <FormField name="username" label="Usuario" hint="Con esto entra. Ej: saul" errors={errors?.username}>
        <Input
          id="username"
          name="username"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          required
          {...fieldA11y("username", errors?.username)}
        />
      </FormField>
      <FormField name="phone" label="Celular (opcional)" errors={errors?.phone}>
        <Input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="300 123 4567"
          {...fieldA11y("phone", errors?.phone)}
        />
      </FormField>
      <FormField
        name="password"
        label="Contraseña"
        hint="Mínimo 6 caracteres"
        errors={errors?.password}
      >
        {/* Visible a propósito: el admin la escribe para compartirla, no para guardarla. */}
        <Input
          id="password"
          name="password"
          type="text"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          required
          {...fieldA11y("password", errors?.password)}
        />
      </FormField>

      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">Rol</legend>
        <div className="grid grid-cols-2 gap-2">
          {ROLES.map((role) => (
            <label
              key={role.value}
              className="has-checked:border-foreground has-checked:bg-secondary has-focus-visible:ring-ring/50 grid cursor-pointer grid-cols-[auto_1fr] items-start gap-2 rounded-lg border p-3 has-focus-visible:ring-3"
            >
              <input
                type="radio"
                name="role"
                value={role.value}
                defaultChecked={role.value === "user"}
                className="accent-foreground mt-0.5 size-4"
              />
              <span className="grid gap-0.5">
                <span className="text-sm font-semibold">{role.label}</span>
                <span className="text-muted-foreground text-xs leading-snug">{role.hint}</span>
              </span>
            </label>
          ))}
        </div>
        {errors?.role?.[0] ? <p className="text-destructive text-sm">{errors.role[0]}</p> : null}
      </fieldset>

      <FormMessage message={state?.message} />

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancelar
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Agregando…" : "Agregar miembro"}
        </Button>
      </DialogFooter>
    </form>
  );
}
