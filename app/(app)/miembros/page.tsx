import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/format";
import { requireUser } from "@/lib/server/session";
import { cn } from "@/lib/utils";
import { AddMemberDialog } from "./add-member-dialog";
import { getMembers, type MemberRow } from "./data";
import { MemberActions } from "./member-actions";
import { formatPhone, whatsappUrl } from "./phone";

export const metadata: Metadata = { title: "Miembros" };

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function summary(members: MemberRow[]) {
  const active = members.filter((m) => !m.banned).length;
  const banned = members.length - active;
  const held = members.reduce((sum, m) => sum + m.holding, 0);
  const people = plural(active, "miembro activo", "miembros activos");
  const off = banned ? `, ${plural(banned, "desactivado", "desactivados")}` : "";
  const goods = held
    ? `Entre todos tienen ${plural(held, "producto", "productos")} en la mano.`
    : "Nadie tiene productos en la mano.";
  return `${people}${off}. ${goods}`;
}

export default async function MiembrosPage() {
  const me = await requireUser();
  const isAdmin = me.role === "admin";
  const members = await getMembers();

  return (
    <>
      <PageHeader
        title="Miembros"
        description={summary(members)}
        actions={isAdmin ? <AddMemberDialog /> : null}
      />
      <ul className="bg-card divide-y rounded-2xl border">
        {members.map((member) => (
          <MemberItem
            key={member.id}
            member={member}
            isSelf={member.id === me.id}
            canManage={isAdmin}
          />
        ))}
      </ul>
    </>
  );
}

function MemberItem({
  member,
  isSelf,
  canManage,
}: {
  member: MemberRow;
  isSelf: boolean;
  canManage: boolean;
}) {
  const wa = whatsappUrl(member.phone);
  const phone = formatPhone(member.phone);

  return (
    <li className="flex items-start gap-3 px-4 py-4 md:items-center md:gap-4 md:px-5">
      <span
        aria-hidden
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold",
          member.banned ? "bg-muted text-muted-foreground" : "bg-secondary text-secondary-foreground",
        )}
      >
        {initials(member.name)}
      </span>

      <div className="grid min-w-0 flex-1 gap-2.5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)] md:items-center md:gap-6">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn("font-semibold", member.banned && "text-muted-foreground")}>
              {member.name}
            </span>
            {isSelf ? <span className="text-muted-foreground text-sm">(tú)</span> : null}
            {member.isAdmin ? <Badge variant="outline">Admin</Badge> : null}
            {member.banned ? (
              <Badge variant="secondary" className="text-muted-foreground">
                Desactivado
              </Badge>
            ) : null}
          </p>
          <p className="text-muted-foreground truncate text-sm">@{member.username}</p>
        </div>

        <div className="grid justify-items-start gap-0.5 text-sm">
          {phone ? (
            <span className="text-muted-foreground tabular-nums">{phone}</span>
          ) : (
            <span className="text-muted-foreground">Sin celular</span>
          )}
          {wa ? (
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 py-0.5 font-medium underline-offset-4 hover:underline"
            >
              <MessageCircle className="size-4" aria-hidden />
              <span>
                Escribir por WhatsApp<span className="sr-only"> a {member.name}</span>
              </span>
            </a>
          ) : null}
        </div>

        <div className="text-sm">
          {member.holding > 0 ? (
            <Link
              href={`/inventario?poseedor=${member.id}`}
              className="font-medium underline underline-offset-4"
            >
              Tiene {plural(member.holding, "producto", "productos")}
            </Link>
          ) : (
            <span className="text-muted-foreground">Sin productos en la mano</span>
          )}
        </div>
      </div>

      {canManage ? (
        <div className="-mt-1 -mr-2 md:my-0">
          <MemberActions member={member} isSelf={isSelf} />
        </div>
      ) : null}
    </li>
  );
}
