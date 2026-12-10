# Stockeo: diseño

**Producto:** inventario compartido de un grupo de amigos que compra y vende (sobre todo celulares usados) por WhatsApp.
**Audiencia:** 5–15 personas, casi siempre desde el celular, con prisa.
**Trabajo principal:** saber qué hay, quién lo tiene y marcar lo vendido en un toque.

## Paleta

| Nombre    | Hex       | Uso |
|-----------|-----------|-----|
| Aluminio  | `#EEF0F3` | Fondo de la app |
| Blanco    | `#FFFFFF` | Superficies: tarjetas, formularios, menús |
| Grafito   | `#23272F` | Texto y botón principal |
| Acero     | `#5E6673` | Texto secundario |
| Etiqueta  | `#FFD43B` | **Solo** la etiqueta de precio |

Estados (texto sobre tinte suave): Disponible `#13795B`, Apartado `#A85F00`, En reparación `#2F5BD3`, Vendido `#5E6673`.
Foco de teclado: `#2F5BD3`. Error: `#C2362B`.
Clases Tailwind: `text-st-disponible`, `bg-st-apartado/12`, `bg-tag`, etc.

## Tipografía

Una sola familia, **Archivo** (variable, eje de ancho 62–125), con el ancho como recurso:

- Títulos y nombres de modelo: condensada (`font-condensed`, 84 %), 700–800.
- Cuerpo: ancho normal, 400–500, 15–16 px.
- Precio en la etiqueta: expandida (112 %), 800, cifras tabulares.
- Escala: 12 · 14 · 16 · 20 · 25 · 31 · 39 px. Cifras siempre con `tabular-nums`.

## Layout

Móvil primero. Barra superior con nombre y cuenta; navegación inferior con "Agregar" al centro.
Escritorio: barra lateral de 240 px y contenido hasta 1152 px. Todo alineado a la izquierda.

```
┌──────────────────────────┐
│ Stockeo              (K) │
│ [Buscar modelo o IMEI  ] │
│ Todos 14  Disponible 9 … │  chips de estado con conteo
│ ┌─────────┐ ┌─────────┐  │
│ │  foto   │ │  foto   │  │  foto primero, 4:5
│ │▷$3.200.0│ │▷$2.100.0│  │  etiqueta amarilla colgada sobre la foto
│ └─────────┘ └─────────┘  │
│ iPhone 16 Pro iPhone 13  │  condensada
│ 128 GB ▮88%   256 GB ▮91%│
│ (K) Kevin     (S) Saúl   │  quién lo tiene
├──────────────────────────┤
│ Inv  Ventas  [+]  Res Miem│
└──────────────────────────┘
```

## Principios

1. **La etiqueta de precio es lo único audaz.** Amarilla, con perforación y leve giro. Nada más usa amarillo.
2. **Foto primero.** En el grupo los productos se reconocen por foto; aquí también.
3. **Una acción, un toque.** Vender, apartar o pasar a otro se hace desde la ficha en una hoja inferior, sin formularios largos.
4. **Un solo movimiento orquestado:** el sello "Vendido" que cae sobre la etiqueta al confirmar una venta. Respeta `prefers-reduced-motion`.
5. **Resumen en frases, no en tarjetas de KPI.** "Hay 9 productos disponibles por $ 21.400.000. Kevin tiene 4."
6. Sin sombras repetidas: superficies planas con borde de 1 px. Sin eyebrows en mayúsculas, sin "→" en botones, sin monospace.

## Copy

Español de Colombia, tuteo, sentence case, voz activa. Los botones dicen qué pasa: "Marcar como vendido", "Pasar a otro", "Agregar producto".
Errores: qué pasó y cómo arreglarlo ("Ese IMEI ya está registrado en iPhone 13 de Saúl").

## Revisión contra el brief

Primer impulso: verde tipo WhatsApp + Inter + dashboard con tarjetas de KPI y sombra gris.
Cambios: verde → amarillo de etiqueta de precio (vocabulario de la reventa; el verde imitaba a WhatsApp).
Inter → Archivo con eje de ancho (nombres largos de modelo caben en 2 columnas en móvil).
Tarjetas de KPI → resumen escrito en frases y tabla por poseedor.
