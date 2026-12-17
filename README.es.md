# WasteNot

*[Read it in English](README.md)*

Red B2B para rescatar excedente de comida en tiempo real. Una panadería o un
restaurante publica un lote que no va a usar hoy, las cocinas cercanas lo ven en
un mapa, lo reservan y la entrega se valida con un QR. Todo sin papel, en
español e inglés.

| Mercado | Lote | Impacto |
| --- | --- | --- |
| ![Mapa del mercado](screenshots/market.png) | ![Ficha del lote](screenshots/lot.png) | ![Panel de impacto](screenshots/impact.png) |

## Levantarlo

Hace falta Docker.

```bash
cp .env.example .env     # en Windows: copy .env.example .env
docker compose up --build
```

Abre <http://localhost:3000>. El primer arranque crea comercios ficticios en
La Paz y Austin y deja lotes en venta. Estado: <http://localhost:3000/api/health>.

Desde un celular en la misma red Wi-Fi: `http://<IP de la PC>:3000`.

## Probar el flujo completo

En <http://localhost:3000/login> se entra con un toque, o con correo y la
contraseña `demo1234`.

| Rol | Cuenta |
| --- | --- |
| Vendedor | `espiga@demo.wastenot.test`, `mesa-andina@demo.wastenot.test`, `sunrise@demo.wastenot.test` |
| Comprador | `sabor-de-casa@demo.wastenot.test`, `eastside@demo.wastenot.test` |
| Comedor comunitario | `manos-unidas@demo.wastenot.test` |
| Administrador | `admin@demo.wastenot.test` |

Con dos navegadores (o una ventana normal y otra privada) se ven los dos lados.

1. Como vendedor, publica un lote con foto: se sugiere un precio y tú decides.
2. Como comprador, encuéntralo en el mapa y resérvalo.
3. Carga un comprobante de pago (cualquier imagen o PDF); el vendedor lo confirma.
4. El vendedor lee el QR del comprador con la cámara desde la app, o escribe el
   código corto.
5. Ambos reciben la nota de compra digital y suben los contadores de impacto.

Los lotes de demo tienen plazos cortos. A los pocos minutos de cargarlos empiezan
una promoción y un cambio de precio programado, al vendedor le avisan que un lote
no se vende y otro pasa a donación. Para empezar de nuevo:

```bash
docker compose exec app npm run demo:reset
```

El administrador tiene el mismo botón en pantalla.

## Qué hace

- **Precios:** sugerencia según categoría, tiempo restante y lo ya vendido; fijo
  o bajando solo hasta un mínimo; cambios programados y promociones; aviso con
  precio rebajado en un toque cuando no se vende.
- **Mercado:** mapa y lista en vivo, con filtros. El lote queda retenido mientras
  un comprador confirma, así no se vende dos veces.
- **Entrega:** recojo o envío, ficha de inocuidad, control de temperatura, vale
  con QR, conforme de recepción y nota de compra con enlace público y PDF. Un
  problema reportado queda abierto hasta que el administrador lo resuelve.
- **Donaciones:** lo que no se vende va gratis a comedores verificados.
- **Avisos:** el comprador se entera de los lotes que le convienen (distancia,
  tipo de cocina, lo que compra), con el motivo, elige hasta qué distancia y puede
  seguir vendedores. Cualquier aviso puede llegar también al dispositivo con la
  app cerrada (web push).
- **Confianza:** registro con licencia sanitaria, aprobación y calificación mutua.
- **Impacto:** kg rescatados, CO₂e evitado, raciones, ingreso recuperado y ahorro,
  CSV y PDF mensual, con la fuente de cada factor.

El pago se hace fuera de la app: el comprador carga el comprobante y el vendedor
lo confirma. La nota de compra no es factura fiscal.

## Arquitectura

Ver el diagrama y las carpetas en el [README en inglés](README.md#architecture).
En resumen: Next.js 16 con PostgreSQL como fuente de verdad, Redis para lo
efímero (sesiones, retenciones, índice geográfico, eventos en vivo) y un proceso
`worker` para todo lo que depende del reloj.

## Desarrollo

Node 22.9 o superior y Docker.

```bash
docker compose up -d db redis   # PostgreSQL en 5440, Redis en 6390
cp .env.example .env            # solo la primera vez
npm install
npm run db:deploy
npm run db:seed
npm run dev                     # la app
npm run worker                  # en otra terminal
```

Si ya corría `docker compose up`, apaga antes la app y el worker:
`docker compose stop app worker`.

```bash
npm test                        # unitarias
npm run test:integration        # necesita db y redis
npm run typecheck
npm run lint
```

## Clasificador de fotos

Cada foto de un lote pasa por un modelo ONNX que la lee como `FRESH` (fresco),
`AGING` (madurando) o `SPOILED` (deteriorado). El administrador elige, en su
panel, qué efecto tiene: adelantar la urgencia de los lotes que maduran (nivel de
precio rebajado antes y aviso «conviene usarlo pronto» a los compradores) y
bloquear fotos de comida deteriorada por encima de una seguridad elegida. Las dos
cosas empiezan apagadas. Si el modelo falla, el lote se publica sin lectura.

El modelo es `models/freshness.onnx`, con `models/freshness.json` que dice su
tamaño de entrada, normalización y etiquetas. **El del repositorio es de
prueba**: solo sigue la luz de la foto (`models/make_placeholder.py` lo crea).
Para usar uno real, pon su `.onnx` y su `.json` ahí, o apunta `FRESHNESS_MODEL` a
otra ruta, y pon `"placeholder": false`.

Un primer modelo opcional, `models/gatekeeper.onnx` con su `.json` (o
`GATEKEEPER_MODEL`), mira antes qué es la foto. Si no es comida se puede
rechazar (empieza apagado), un envase cerrado no se juzga por su aspecto y solo
los alimentos abiertos pasan al modelo de frescura. Se entrena con
`ml/train_dos_modelos_colab.ipynb`; sin el archivo, la app funciona igual.

## Antes de usarlo con datos reales

- Dejar `DEMO_MODE` apagado (docker compose lo hace salvo que `.env` lo active): las cuentas de demo dejan entrar a cualquiera.
- Servirlo con HTTPS y poner la dirección pública en `APP_URL`. Los avisos al
  dispositivo solo funcionan con HTTPS o en `localhost`, así que no desde un
  celular por la dirección Wi-Fi.
- Poner `POSTGRES_PASSWORD` en `.env` antes de crear la base por primera vez.
- Ponerlo detrás de un proxy que ponga `x-forwarded-for`: los límites de intentos
  de ingreso y registro distinguen a quien llama por esa cabecera.

## Volver a un paso anterior

Cada paso es un commit y cada fase terminada tiene una etiqueta (`fase-0`, `fase-1`...).

```bash
git log --oneline            # ver los pasos
git switch --detach <id>     # mirar el proyecto como estaba
git switch main              # volver a lo último
git revert <id>              # deshacer un paso sin perder el historial
```

El código vuelve atrás, la base de datos no. Para empezarla de cero:
`docker compose down -v` (borra los datos locales de WasteNot).
