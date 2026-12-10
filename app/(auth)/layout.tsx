import { APP_NAME } from "@/lib/constants";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-5 py-12">
      <header className="grid gap-3">
        <div className="flex items-end gap-3">
          <h1 className="font-condensed text-5xl leading-none font-extrabold tracking-tight">
            {APP_NAME}
          </h1>
          <span className="price-tag mb-1 text-sm">del grupo</span>
        </div>
        <p className="text-muted-foreground max-w-[32ch] text-base">
          Lo que hay, quién lo tiene y qué se vendió.
        </p>
      </header>
      {children}
    </main>
  );
}
