import Link from "next/link";
import { STALE_DAYS } from "@/lib/constants";
import { daysSince } from "@/lib/format";
import { productTitle, type ProductDTO } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Battery, CATEGORY_ICON, MemberChip, PriceTag, StatusBadge } from "./bits";

/** Tarjeta de vitrina: foto primero, etiqueta colgada sobre la foto, quién lo tiene abajo. */
export function ProductCard({ product }: { product: ProductDTO }) {
  const Icon = CATEGORY_ICON[product.category];
  const title = productTitle(product);
  const sold = product.status === "vendido";
  const age = daysSince(product.purchasedAt ?? product.createdAt);
  const stale = product.status === "disponible" && age > STALE_DAYS;
  const cover = product.photos[0];

  return (
    <article className="group relative grid gap-2.5">
      <div className="bg-muted relative aspect-[4/5] overflow-hidden rounded-xl">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- fotos locales o de Cloudinary
          <img
            src={cover}
            alt=""
            loading="lazy"
            className={cn("size-full object-cover", sold && "grayscale")}
          />
        ) : (
          <div className="text-muted-foreground flex size-full items-center justify-center">
            <Icon className="size-10" aria-hidden />
          </div>
        )}
        {product.status !== "disponible" && (
          <StatusBadge status={product.status} className="bg-card/95 absolute top-2 left-2" />
        )}
        {product.stock > 1 && (
          <span className="bg-card/95 absolute top-2 right-2 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums">
            ×{product.stock}
          </span>
        )}
        <div className="absolute bottom-2.5 left-0">
          <PriceTag value={product.askingPrice} size="sm" className={cn(sold && "opacity-70")} />
        </div>
      </div>
      <div className="grid gap-1 px-0.5">
        <h3 className="font-condensed text-[1.05rem] leading-tight font-bold">
          <Link
            href={`/productos/${product.id}`}
            className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none group-has-[a:focus-visible]:underline"
          >
            {title}
          </Link>
        </h3>
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm">
          {product.color ? <span className="truncate">{product.color}</span> : null}
          <Battery value={product.batteryHealth} className="text-foreground font-medium" />
          {stale ? <span className="text-st-apartado font-medium">{age} días</span> : null}
        </div>
        <MemberChip name={product.holder.name} label="Lo tiene" className="text-sm" />
      </div>
    </article>
  );
}
