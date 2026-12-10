"use client";

import { EllipsisVertical, KeyRound, Pencil, ShieldCheck, ShieldOff, UserCheck, UserX } from "lucide-react";
import { useState } from "react";
import {
  setMemberActiveAction,
  setMemberPasswordAction,
  setMemberRoleAction,
  updateMemberAction,
} from "@/actions/members";
import { FormField, FormMessage } from "@/components/form-field";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import type { MemberRow } from "./data";
import { fieldA11y, useMemberAction } from "./use-member-action";

type Panel = "edit" | "password" | "role" | "active" | null;

/** Menú de admin para un miembro. `isSelf`: no se puede quitar el admin ni desactivar a sí mismo. */
export function MemberActions({ member, isSelf }: { member: MemberRow; isSelf: boolean }) {
  const [panel, setPanel] = useState<Panel>(null);
  const close = () => setPanel(null);
  const onOpenChange = (open: boolean) => {
    if (!open) close();
  };

  return (
    <>
      {/* modal={false}: evita que el body quede bloqueado al abrir un diálogo desde el menú. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Opciones de ${member.name}`}>
            <EllipsisVertical aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => setPanel("edit")}>
            <Pencil aria-hidden />
            Editar datos
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setPanel("password")}>
            <KeyRound aria-hidden />
            Cambiar contraseña
          </DropdownMenuItem>
          {isSelf ? null : (
            <>
              <DropdownMenuItem onSelect={() => setPanel("role")}>
                {member.isAdmin ? <ShieldOff aria-hidden /> : <ShieldCheck aria-hidden />}
                {member.isAdmin ? "Quitar admin" : "Hacer admin"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant={member.banned ? "default" : "destructive"}
                onSelect={() => setPanel("active")}
              >
                {member.banned ? <UserCheck aria-hidden /> : <UserX aria-hidden />}
                {member.banned ? "Activar" : "Desactivar"}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={panel === "edit"} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <EditForm member={member} onDone={close} />
        </DialogContent>
      </Dialog>

      <Dialog open={panel === "password"} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <PasswordForm member={member} onDone={close} />
        </DialogContent>
      </Dialog>

      <AlertDialog open={panel === "role"} onOpenChange={onOpenChange}>
        <AlertDialogContent>
          <RoleForm member={member} onDone={close} />
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={panel === "active"} onOpenChange={onOpenChange}>
        <AlertDialogContent>
          <ActiveForm member={member} onDone={close} />
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

type FormProps = { member: MemberRow; onDone: () => void };

function EditForm({ member, onDone }: FormProps) {
  const { state, pending, onSubmit } = useMemberAction(updateMemberAction, "Cambios guardados", onDone);
  const errors = state?.fieldErrors;
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <input type="hidden" name="userId" value={member.id} />
      <DialogHeader>
        <DialogTitle className="text-lg font-bold">Editar datos</DialogTitle>
        <DialogDescription>El usuario @{member.username} no cambia.</DialogDescription>
      </DialogHeader>
      <FormField name="name" label="Nombre" errors={errors?.name}>
        <Input
          id="name"
          name="name"
          defaultValue={member.name}
          autoComplete="off"
          required
          {...fieldA11y("name", errors?.name)}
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
          defaultValue={member.phone}
          {...fieldA11y("phone", errors?.phone)}
        />
      </FormField>
      <FormMessage message={state?.message} />
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancelar
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Guardar cambios"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function PasswordForm({ member, onDone }: FormProps) {
  const { state, pending, onSubmit } = useMemberAction(
    setMemberPasswordAction,
    "Contraseña cambiada",
    onDone,
  );
  const errors = state?.fieldErrors;
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <input type="hidden" name="userId" value={member.id} />
      <DialogHeader>
        <DialogTitle className="text-lg font-bold">Cambiar contraseña</DialogTitle>
        <DialogDescription>
          Escribe una nueva para {member.name} y mándasela por WhatsApp. La anterior deja de servir.
        </DialogDescription>
      </DialogHeader>
      <FormField name="password" label="Contraseña nueva" hint="Mínimo 6 caracteres" errors={errors?.password}>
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
      <FormMessage message={state?.message} />
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancelar
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending ? "Cambiando…" : "Cambiar contraseña"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function RoleForm({ member, onDone }: FormProps) {
  // Se fija al abrir: así el texto no cambia mientras el diálogo se cierra con los datos nuevos.
  const [makeAdmin] = useState(!member.isAdmin);
  const { state, pending, onSubmit } = useMemberAction(
    setMemberRoleAction,
    makeAdmin ? `${member.name} ahora es admin` : `${member.name} ya no es admin`,
    onDone,
  );
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <input type="hidden" name="userId" value={member.id} />
      <input type="hidden" name="role" value={makeAdmin ? "admin" : "user"} />
      <AlertDialogHeader>
        <AlertDialogTitle className="text-lg font-bold">
          {makeAdmin ? `¿Hacer admin a ${member.name}?` : `¿Quitarle el admin a ${member.name}?`}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {makeAdmin
            ? "Podrá agregar miembros, cambiar contraseñas y desactivar cuentas."
            : "Seguirá usando Stockeo como miembro, pero ya no podrá manejar cuentas."}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <FormMessage message={state?.message} />
      <AlertDialogFooter>
        <AlertDialogCancel type="button">Cancelar</AlertDialogCancel>
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : makeAdmin ? "Hacer admin" : "Quitar admin"}
        </Button>
      </AlertDialogFooter>
    </form>
  );
}

function ActiveForm({ member, onDone }: FormProps) {
  const [activate] = useState(member.banned);
  const { state, pending, onSubmit } = useMemberAction(
    setMemberActiveAction,
    activate ? `Cuenta de ${member.name} activada` : `Cuenta de ${member.name} desactivada`,
    onDone,
  );
  const products = member.holding === 1 ? "1 producto" : `${member.holding} productos`;
  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <input type="hidden" name="userId" value={member.id} />
      <input type="hidden" name="active" value={activate ? "true" : "false"} />
      <AlertDialogHeader>
        <AlertDialogTitle className="text-lg font-bold">
          {activate ? `¿Activar a ${member.name}?` : `¿Desactivar a ${member.name}?`}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {activate
            ? "Podrá volver a entrar con su usuario y contraseña."
            : "No podrá entrar a Stockeo y se cerrará su sesión. Sus ventas y su historial se quedan."}
        </AlertDialogDescription>
      </AlertDialogHeader>
      {!activate && member.holding > 0 ? (
        <p className="bg-st-apartado/12 text-st-apartado rounded-lg px-3 py-2 text-sm font-medium">
          Tiene {products} en la mano. {member.holding === 1 ? "Pásalo" : "Pásalos"} a otro miembro antes o
          después.
        </p>
      ) : null}
      <FormMessage message={state?.message} />
      <AlertDialogFooter>
        <AlertDialogCancel type="button">Cancelar</AlertDialogCancel>
        <Button type="submit" variant={activate ? "default" : "destructive"} disabled={pending}>
          {pending ? "Guardando…" : activate ? "Activar" : "Desactivar"}
        </Button>
      </AlertDialogFooter>
    </form>
  );
}
