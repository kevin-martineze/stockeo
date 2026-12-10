# Stockeo

Inventario compartido del grupo de compra y venta: qué hay, quién lo tiene, qué se vendió y cuánto se ganó.

Next.js 16 (frontend y backend en el mismo proyecto), shadcn/ui, MongoDB con Mongoose y Better Auth.

## Qué hace

- **Inventario** con foto, etiqueta de precio, batería, estado y quién lo tiene. Busca por modelo, color o IMEI; filtra por estado, poseedor y categoría.
- **Agregar producto** pegando el mensaje de WhatsApp ("16 pro 128gb 88% 3.2m") para llenar los campos solos. Fotos desde la cámara, comprimidas antes de subir.
- **Acciones rápidas** en la ficha: marcar como vendido, pasar a otro, apartar, cambiar precio, mandar a reparación, cambiar unidades.
- **Publicar en WhatsApp**: arma el texto y abre el menú de compartir del celular con las fotos.
- **Historial** de cada producto (quién hizo qué y cuándo) y **ventas** con ganancia, comprador y garantía.
- **Resumen** escrito en frases: plata invertida, qué tiene cada uno, productos estancados y apartados.
- **Miembros**: el admin crea las cuentas (no hay registro abierto), cambia contraseñas, roles y desactiva cuentas.
- Se instala en el celular como app (PWA).

## Correr en local

Requiere Node 22 y pnpm.

```bash
pnpm install
cp .env.example .env.local   # y pon un BETTER_AUTH_SECRET: openssl rand -base64 32
```

En una terminal, la base de datos local (no hay que instalar MongoDB; descarga el binario la primera vez):

```bash
pnpm db
```

En otra terminal:

```bash
pnpm dev
```

Abre http://localhost:3000. La primera vez te pide crear la cuenta de administrador.

Datos de prueba (4 cuentas y 12 productos; la contraseña está en `scripts/seed.ts`):

```bash
pnpm seed
```

Otros comandos: `pnpm typecheck`, `pnpm lint`, `pnpm test` (parser de WhatsApp).

## Publicar (casi gratis)

1. **Base de datos**: crea un cluster M0 gratis en MongoDB Atlas y copia la URI en `MONGODB_URI`.
2. **Fotos**: crea una cuenta gratis en Cloudinary y llena `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`. Sin esto las fotos se guardan en `public/uploads`, que solo sirve en local.
3. **App**: sube el repo a GitHub e impórtalo en Vercel. Agrega las variables de `.env.example` con `BETTER_AUTH_URL` igual a la URL de Vercel.
4. **Notificaciones**: agrega `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` y `CRON_SECRET` en Vercel. `vercel.json` programa dos avisos diarios: 8 a. m. (apartados que vencen hoy; los lunes, productos quietos) y 8 p. m. (resumen de ventas). Para probarlos en local:
   `curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/noche`
   En iPhone las notificaciones solo llegan si la app está agregada a la pantalla de inicio (iOS 16.4+).

## Estructura

```
app/(auth)/          login y primera cuenta
app/(app)/           inventario, productos, ventas, resumen, miembros
app/api/auth/        Better Auth
app/api/uploads/     subida de fotos
actions/             Server Actions (cada una valida sesión con requireUser)
lib/server/          base de datos, sesión, consultas
lib/whatsapp.ts      leer mensajes del grupo y armar el texto para publicar
models/              Product, Sale, Movement y la vista de User
docs/DISENO.md       paleta, tipografía y principios de diseño
```
