"use client";

import { useActionState } from "react";
import { loginAction } from "@/actions/auth";
import { FormField, FormMessage } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  const errors = state?.fieldErrors;

  return (
    <form action={action} className="bg-card grid gap-5 rounded-2xl border p-5">
      <FormField name="username" label="Usuario" errors={errors?.username}>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          required
          aria-invalid={!!errors?.username}
        />
      </FormField>
      <FormField name="password" label="Contraseña" errors={errors?.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={!!errors?.password}
        />
      </FormField>
      <FormMessage message={state?.message} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
      <p className="text-muted-foreground text-sm">
        ¿Sin cuenta? Pídesela al admin del grupo.
      </p>
    </form>
  );
}
