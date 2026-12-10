import { cookies } from "next/headers";
import { AppSidebar, BottomNav, SiteHeader } from "@/components/app/app-nav";
import { PushProvider } from "@/components/app/push";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { countByStatus } from "@/lib/server/products";
import { requireUser } from "@/lib/server/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const [counts, cookieStore] = await Promise.all([countByStatus({}), cookies()]);
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <PushProvider>
      <SidebarProvider
        defaultOpen={defaultOpen}
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 64)",
            "--header-height": "calc(var(--spacing) * 14)",
          } as React.CSSProperties
        }
      >
        <AppSidebar variant="inset" user={user} counts={counts} />
        <SidebarInset>
          <SiteHeader user={user} />
          <div className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-28 md:px-6 md:pt-6 md:pb-10 lg:px-8">
            {children}
          </div>
        </SidebarInset>
        <BottomNav />
      </SidebarProvider>
    </PushProvider>
  );
}
