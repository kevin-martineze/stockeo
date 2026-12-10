"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { toast } from "sonner";
import type { ActionState } from "@/lib/types";

type ServerAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * useActionState + toast al terminar bien.
 * Se envía con onSubmit (no con `action`) para que React no vacíe el formulario
 * cuando hay errores y la persona no tenga que escribir todo otra vez.
 */
export function useMemberAction(action: ServerAction, successMessage: string, onDone: () => void) {
  const [state, dispatch, pending] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const result = await action(prev, formData);
      if (result?.ok) {
        toast.success(successMessage);
        onDone();
      }
      return result;
    },
    null,
  );

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return { state, pending, onSubmit };
}

/** aria-invalid y aria-describedby para un control dentro de FormField. */
export function fieldA11y(name: string, errors?: string[]) {
  return errors?.length
    ? { "aria-invalid": true as const, "aria-describedby": `${name}-error` }
    : {};
}
