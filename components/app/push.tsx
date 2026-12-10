"use client";

import { Bell, BellOff, Share } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  removePushSubscriptionAction,
  savePushSubscriptionAction,
  sendTestPushAction,
} from "@/actions/push";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/*
 * Notificaciones push: registra /sw.js, guarda la suscripción de este equipo y
 * ofrece activarlas desde el menú de la cuenta y desde un aviso en el inventario.
 */

type PushState = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";

type PushContextValue = {
  state: PushState;
  busy: boolean;
  enable: () => Promise<void>;
  disable: () => Promise<void>;
  test: () => Promise<void>;
  openSettings: () => void;
};

const PushContext = createContext<PushContextValue | null>(null);

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = window.atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function isIOS() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

async function registration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  return existing ?? navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
}

export function PushProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function detect(): Promise<PushState> {
      if (!PUBLIC_KEY) return "unsupported";
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return isIOS() && !isStandalone() ? "ios-install" : "unsupported";
      }
      const reg = await registration();
      const sub = await reg.pushManager.getSubscription();
      if (sub) return "on";
      return Notification.permission === "denied" ? "denied" : "off";
    }
    detect()
      .then((s) => !cancelled && setState(s))
      .catch(() => !cancelled && setState("unsupported"));
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = useCallback(async () => {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        if (permission === "denied") toast.error("Las notificaciones quedaron bloqueadas en este navegador.");
        return;
      }
      const reg = await registration();
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(PUBLIC_KEY),
        }));
      const res = await savePushSubscriptionAction(sub.toJSON(), navigator.userAgent);
      if (!res?.ok) {
        toast.error(res?.message ?? "No se pudieron activar. Intenta de nuevo.");
        return;
      }
      setState("on");
      toast.success("Notificaciones activadas en este equipo");
    } catch {
      toast.error("No se pudieron activar. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      const reg = await registration();
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await removePushSubscriptionAction(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
      toast.success("Notificaciones desactivadas en este equipo");
    } finally {
      setBusy(false);
    }
  }, []);

  const test = useCallback(async () => {
    setBusy(true);
    try {
      const res = await sendTestPushAction();
      if (res?.ok) toast.success(res.message);
      else toast.error(res?.message ?? "No se pudo enviar la prueba.");
    } finally {
      setBusy(false);
    }
  }, []);

  const value = useMemo<PushContextValue>(
    () => ({ state, busy, enable, disable, test, openSettings: () => setOpen(true) }),
    [state, busy, enable, disable, test],
  );

  return (
    <PushContext.Provider value={value}>
      {children}
      <NotificationsDialog open={open} onOpenChange={setOpen} />
    </PushContext.Provider>
  );
}

export function usePush() {
  const ctx = useContext(PushContext);
  if (!ctx) throw new Error("usePush necesita <PushProvider>");
  return ctx;
}

const NOTICES = [
  "Alguien te pasa un producto.",
  "Venden un producto tuyo o que tenías, con la ganancia si eres el dueño.",
  "Un apartado vence hoy (a las 8 a. m.).",
  "Tienes productos con más de 15 días sin venderse (los lunes).",
  "Resumen de ventas del día (a las 8 p. m., si hubo ventas).",
];

function IOSInstallSteps() {
  return (
    <p className="text-sm">
      En iPhone las notificaciones solo funcionan con la app en la pantalla de inicio. Abre esta página en
      Safari, toca <Share className="inline size-4 align-[-0.15em]" aria-label="Compartir" />, elige
      &ldquo;Agregar a inicio&rdquo; y abre la app desde ese ícono.
    </p>
  );
}

function NotificationsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { state, busy, enable, disable, test } = usePush();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Notificaciones</DialogTitle>
          <DialogDescription>Te avisamos en este equipo cuando:</DialogDescription>
        </DialogHeader>
        <ul className="text-muted-foreground grid list-disc gap-1.5 pl-5 text-sm">
          {NOTICES.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>

        {state === "ios-install" && <IOSInstallSteps />}
        {state === "denied" && (
          <p className="text-sm">
            Bloqueaste las notificaciones para esta app. Permítelas en los ajustes del navegador y vuelve a
            abrir esta ventana.
          </p>
        )}
        {state === "unsupported" && (
          <p className="text-sm">Este navegador no permite notificaciones. Prueba con Chrome o Safari.</p>
        )}

        <DialogFooter className="gap-2 sm:justify-start">
          {state === "off" && (
            <Button onClick={enable} disabled={busy}>
              <Bell aria-hidden />
              Activar notificaciones
            </Button>
          )}
          {state === "on" && (
            <>
              <Button onClick={test} disabled={busy}>
                <Bell aria-hidden />
                Enviar prueba
              </Button>
              <Button variant="outline" onClick={disable} disabled={busy}>
                <BellOff aria-hidden />
                Desactivar en este equipo
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const DISMISS_KEY = "push-aviso-cerrado";

/** Aviso en el inventario para quien aún no activa las notificaciones en este equipo. */
export function PushBanner() {
  const { state, busy, enable, openSettings } = usePush();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    // Se lee después de montar para que el HTML del servidor y del cliente coincidan.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
  }, []);

  if (dismissed || (state !== "off" && state !== "ios-install")) return null;

  function close() {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  }

  return (
    <div className="bg-muted flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl px-4 py-3">
      <Bell className="size-5 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1 basis-56 text-sm">
        {state === "off"
          ? "Activa las notificaciones para saber cuando te pasen un producto o vendan uno tuyo."
          : "Para recibir avisos en iPhone, agrega la app a la pantalla de inicio."}
      </p>
      <div className="flex gap-2">
        {state === "off" ? (
          <Button size="sm" onClick={enable} disabled={busy}>
            Activar
          </Button>
        ) : (
          <Button size="sm" onClick={openSettings}>
            Ver cómo
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={close}>
          Ahora no
        </Button>
      </div>
    </div>
  );
}
