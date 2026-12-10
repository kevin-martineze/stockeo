"use client";

import { useActionState } from "react";
import { setupAction } from "@/actions/auth";
import { FormField, FormMessage } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SetupForm() {
  const [state, action, pending] = useActionState(setupAction, null);
  const errors = state?.fieldErrors;

  return (
    <form action={action} className="bg-card grid gap-5 rounded-2xl border p-5">
      <div className="grid gap-1">
        <h2 className="text-xl font-bold">Crea la cuenta de administrador</h2>
        <p className="text-muted-foreground text-sm">
          Es la primera vez que se abre. Con esta cuenta luego creas las de tus amigos.
        </p>
      </div>
      <FormField name="name" label="Tu nombre" errors={errors?.name}>
        <Input id="name" name="name" autoComplete="name" required />
      </FormField>
      <FormField
        name="username"
        label="Usuario"
        hint="Con esto entras. Ej: kevin"
        errors={errors?.username}
      >
        <Input id="username" name="username" autoCapitalize="none" autoCorrect="off" required />
      </FormField>
      <FormField name="phone" label="Celular (opcional)" errors={errors?.phone}>
        <Input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" />
      </FormField>
      <FormField name="password" label="Contraseña" hint="Mínimo 6 caracteres" errors={errors?.password}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </FormField>
      <FormMessage message={state?.message} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Creando…" : "Crear cuenta y entrar"}
      </Button>
    </form>
  );
}
