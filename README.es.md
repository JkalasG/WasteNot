<p align="center">
  <img src="propuesta/seleccionado/banners/banner-02-dark-tech-logistica.png" alt="WasteNot: convierte el excedente de cocina en la preparación de hoy" width="100%">
</p>

# WasteNot

*[Read it in English](README.md)*

**Un mercado que dura horas, no días.** Una panadería, un restaurante o un hotel publica un
lote de comida que hoy no va a usar. Las cocinas cercanas lo ven en un mapa en vivo, lo reservan
y la entrega se valida con un código QR. Dos modelos de IA leen la foto de cada lote, en nuestro
propio servidor, y cada kilo rescatado se cuenta en la entrega.

Hecho para **Arbiter Hacks V1** (Theme Track "Rethinking Waste") y presentado a **SLAY HACKS 2026**.

![Modo juez: tres teléfonos en vivo y una guía que explica qué hace cada acción](screenshots/judge-mode.png)

| | |
| --- | --- |
| **13.667** fotos y **41.001** lecturas de los modelos en las pruebas, 0 errores de lectura | **45 ms** de mediana para leer una foto, en la CPU del servidor (95 % por debajo de 131 ms) |
| **73,5 % → 0 %** de pescado fresco bloqueado por error, modelo v1 → v2 | **7,7 % → 84,6 %** de pollo en mal estado detectado, modelo v1 → v2 |
| **99,2 %** de las fotos frescas de prueba se publica, **87,2 %** de las malas se bloquea | **96 %** de las fotos de internet que no son comida se rechaza, y **los fallos también se publican** |
| **0** fotos salen del servidor: los dos modelos corren dentro de la app | **87** pruebas unitarias, más pruebas de integración |

## Pruébalo en 60 segundos

Necesitas Docker y Chrome (Edge y otros navegadores Chromium deberían funcionar; el modo juez se
probó en Chrome).

```bash
cp .env.example .env     # en Windows: copy .env.example .env
docker compose up --build
```

Abre <http://localhost:3000>. Con `DEMO_MODE=true` (lo que trae `.env.example`) la portada es el
**modo juez**: tres teléfonos lado a lado, ya con sesión iniciada como tres comercios ficticios
distintos, y una guía a la derecha.

| Teléfono | Comercio | Qué muestra |
| --- | --- | --- |
| Vendedor | Panadería La Espiga | Publicar un lote a partir de una foto |
| Comprador | Comedor Sabor de Casa | El mapa en vivo y las reservas |
| Cocina comunitaria | Manos Unidas | El mismo mercado, desde la cocina que recibe donaciones |

La guía no dice nada hasta que haces algo. Entonces explica qué acaba de pasar, qué ven los otros
teléfonos y qué hacer a continuación, e ilumina el teléfono donde ocurre:

1. **En el teléfono del vendedor, toca una foto de muestra.** Los dos modelos la leen y llenan el
   formulario. La guía muestra lo que vieron: qué es, qué tan fresca se ve y en cuántos
   milisegundos.
2. **Prueba el pan con moho y el perro, o sube tu propia foto.** La comida en mal estado y lo que
   no es comida se rechazan antes de que alguien pueda comprar.
3. **Publica el lote.** Aparece en los mapas del comprador y de la cocina, el más cercano primero.
4. **Resérvalo en el teléfono del comprador.** El lote queda retenido para ese comprador, así que
   nunca se vende dos veces.
5. **Paga, confirma y entrega.** El comprador sube un comprobante de pago, el vendedor lo
   confirma y escanea el QR del comprador. Ambos reciben una nota de compra y los contadores de
   impacto se mueven.
6. **Espera unos minutos.** Un lote que no se vende pasa a ser una donación gratuita para
   cocinas comunitarias verificadas.

"Entrar a la app real" (arriba a la derecha) abre el inicio de sesión normal, y el botón verde de
arriba a la izquierda de la app vuelve al modo juez. Cada teléfono también tiene "Abrir en
pantalla completa".

> Cada teléfono guarda su propia sesión en su propia dirección `*.localhost`, así que el modo
> juez funciona al abrir `http://localhost:3000` en Chrome. Con cualquier otra dirección, la
> página pasa a un recorrido paso a paso con los mismos escenarios, un teléfono a la vez. Para
> empezar de nuevo: `docker compose exec app npm run demo:reset`.

El primer arranque crea los datos de demostración: **30 comercios ficticios** en La Paz (Bolivia)
y Austin (Texas), unos 30 lotes a la venta con fotos reales de Wikimedia Commons y **28
intercambios terminados** (8 de ellos donaciones) para que la pantalla de impacto nunca esté
vacía. La interfaz está en inglés por defecto y en español con el interruptor `ES | EN`.

## El problema

Alrededor de un tercio de la comida que se produce en el mundo se pierde o se desperdicia (FAO).
Gran parte de ese excedente está perfectamente bien: el pan de esta mañana, las verduras cortadas
para un almuerzo que tuvo menos clientes de los previstos, la carne porcionada de un banquete. Se
tira porque el negocio que la tiene y la cocina que la necesita nunca se encuentran antes de que
venza, y porque nadie tiene tiempo de organizarlo.

Las apps de consumo venden bolsas sorpresa a particulares. WasteNot es el otro lado: **de negocio
a negocio, en horas y no en días**, con una donación gratuita como último recurso, y con el efecto
medido en cada entrega en lugar de estimado después.

## Qué hace

- **Primero la foto.** La foto de un lote se lee en cuanto se elige y llena la categoría, el
  estado, el almacenamiento y el nombre. La cantidad, los precios, los alérgenos y los horarios
  nunca se adivinan.
- **Precios que bajan.** El precio baja a medida que se cierra la ventana de recojo. El vendedor
  también puede fijar un piso, programar cambios y recibir un aviso de "no se vende" con un precio
  menor a un toque.
- **Mapa en vivo.** Leaflet y OpenStreetMap, actualizado con eventos del servidor, el más cercano
  primero o el más urgente primero, con filtros por categoría, distancia y precio.
- **Un lote, un comprador.** Un lote queda retenido para un comprador mientras confirma. Las
  reservas son actualizaciones condicionales, así que una carrera tiene un solo ganador (hay una
  prueba de integración para eso).
- **Donaciones.** Un lote que no se vende pasa a ser gratuito para cocinas comunitarias
  verificadas cercanas.
- **Una entrega auditable.** Vale QR leído con la cámara del teléfono (o un código corto),
  control de temperatura, control de recepción con foto, una nota de compra digital con enlace
  público de verificación y calificaciones mutuas. Un problema reportado sigue abierto hasta que
  lo resuelve el administrador.
- **Avisos.** Los compradores se enteran de los lotes que les convienen, con el motivo, incluso
  con la app cerrada (web push).
- **Registro con licencia sanitaria** y aprobación del administrador.

## Impacto, medido

Por cada intercambio completado la app guarda el peso en el momento de la entrega y, a partir de
él:

| Medida | Cómo se calcula |
| --- | --- |
| **Comida rescatada (kg)** | Peso del lote en la entrega, separado en vendido y donado |
| **CO₂e evitado (kg)** | kg rescatados × el factor de emisión de su categoría (`src/lib/impact.ts`): vegetales 0,53, proteínas a base de pollo 9,87, lácteos 3,15, panadería 1,57, preparaciones base 2,09 kg CO₂e por kg. De Poore & Nemecek (2018), Science, según lo publica [Our World in Data](https://ourworldindata.org/grapher/ghg-per-kg-poore). Una estimación, no una medición |
| **Equivalente en comidas** | kg rescatados ÷ 0,42 kg por comida, el factor que recomienda [WRAP](https://wrap.ngo/resources/guide/reporting-amounts-food-surplus-redistributed-weight-and-meal-equivalents-wrap) |
| **Dinero recuperado / ahorrado** | Lo que recupera el vendedor y lo que ahorra el comprador frente al precio de referencia. Se excluyen los costos de envío: pagan el transporte, no la comida |
| **Tasa de rescate** | De la comida publicada y ya cerrada, la parte (en kg) que se entregó en lugar de vencer |
| **Tiempo hasta la reserva** | Tiempo promedio entre la publicación y la reserva del comprador |
| **Parte de su propio desperdicio** | Cada vendedor puede ingresar una línea base semanal de desperdicio; el perfil muestra qué parte se rescató en los últimos 30 días |

La pantalla **Impacto** muestra esto para toda la red y para el comercio con sesión, con un CSV y
un PDF mensuales, y cita la fuente de cada factor. Las cifras de la demo salen de comercios
ficticios y de un historial cargado de antemano.

## La IA, y dónde se queda corta

Dos clasificadores MobileNetV3-small se ejecutan **dentro del propio servidor de la app** con
ONNX Runtime en la CPU. Ninguna foto sale de la máquina y no se envía nada a un servicio externo.
Juntos tardan una mediana de **45 ms por foto** (el 95 % por debajo de 131 ms).

| | Portero | Frescura |
| --- | --- | --- |
| Pregunta | ¿Qué muestra la foto? | ¿Qué tan fresca se ve la comida? |
| Clases | `PRODUCE`, `PROTEIN`, `BAKERY`, `PACKAGED`, `NOT_FOOD` | `FRESH`, `AGING`, `SPOILED` |
| Archivos | `models/gatekeeper.onnx` + `.json` | `models/freshness.onnx` + `.json` |
| Entrenamiento | `ml/train_dos_modelos_colab.ipynb` (PyTorch, Colab) | El mismo cuaderno, más una v1 para comparar |

Los datos de entrenamiento son todos públicos: conjuntos de frescura de pollo, pescado, pan, carne
y frutas y verduras, Food-5K (comida / no comida) y el Grocery Store Dataset (productos
envasados). Los scripts de los conjuntos están en `ml/`; las fotos no están en el repositorio.

**Cómo se usa una foto** (`src/lib/freshness-model.ts`, `src/lib/freshness.ts`):

1. El portero mira primero. Si está al menos 85 % seguro de que la foto no es comida, la foto se
   puede rechazar. Si está al menos 70 % seguro de que es un envase sellado, la frescura *no* se
   juzga: manda la fecha de vencimiento, no el aspecto.
2. Solo la comida abierta pasa al modelo de frescura.
3. Si el portero está al menos 60 % seguro de una categoría, se llena el formulario. Nunca los
   alérgenos, las cantidades, los precios ni las fechas.
4. Un modelo que falla nunca detiene a un vendedor: el lote se publica sin lectura.

**La IA informa y las personas deciden.** Lo que pueden hacer los modelos es un ajuste del
administrador, y los bloqueos están **apagados por defecto**:

| Ajuste | Efecto | Recomendación |
| --- | --- | --- |
| Adelantar la urgencia | Un lote que se ve envejecido o en mal estado pasa antes a un nivel de precio menor | Seguro de encender: si se equivoca, no impide publicar a nadie |
| Bloquear fotos en mal estado | Rechaza la foto de una comida que se ve en mal estado | Mantener apagado hasta probar con fotos reales |
| Rechazar fotos que no son comida | Rechaza las fotos que el portero da por seguro que no son comida | **Mantener apagado** |

En modo demo los bloqueos están encendidos, así que una foto en mal estado o que no es comida se
rechaza a la vista.

### Qué encontraron las pruebas

Ejecutamos el código real de la app sobre **13.667 fotos y 41.001 inferencias**, incluidas 380
fotos no relacionadas de internet, y publicamos el resultado por foto (CSV y gráficos en
`ml/resultados/`). **La versión 2 es claramente mejor que la versión 1.**

**Versión 1 → versión 2** (bloqueo con 90 % de certeza; "fresco bloqueado" es un error):

| Producto | Fotos | Exactitud | Malo bloqueado | Fresco bloqueado |
| --- | --- | --- | --- | --- |
| Carne | 268 | 56,3 → **100 %** | 100 → 100 % | 0 → 0 % |
| Pollo | 59 | 30,5 → **100 %** | 7,7 → **84,6 %** | 0 → 0 % |
| Pescado | 719 | 46,0 → **83,4 %** | 60,0 → 76,8 % | **73,5 → 0 %** |
| Pan | 62 | 32,3 → **96,8 %** | 88,9 → 88,9 % | **35,8 → 0 %** |
| Fruta | 599 | 98,7 → 98,8 % | 92,5 → 92,5 % | 0 → 0,3 % |
| Verdura | 578 | 96,0 → 96,4 % | 89,9 → 93,5 % | 0,3 → 1,3 % |

| Comida fresca bloqueada por error | Comida en mal estado bloqueada |
| --- | --- |
| ![Comida fresca bloqueada por error, v1 y v2](ml/resultados/fresco_bloqueado.png) | ![Comida en mal estado bloqueada, v1 y v2](ml/resultados/podrido_bloqueado.png) |

**La app completa, foto por foto** (con los dos bloqueos encendidos): en fotos reservadas para
prueba, se publica el **99,2 %** de la comida fresca y se bloquea el **87,2 %** de la que está en
mal estado. El portero acierta la clase en el 96,8 % a 100 % de las fotos de vegetales,
proteínas, panadería y envasados, y rechaza el **97,6 %** de las fotos que no son comida.

**En fotos no relacionadas de internet** (la prueba honesta, la más cercana a lo que subirá un
usuario real):

| Grupo | Fotos | Respuesta correcta | Exactitud |
| --- | --- | --- | --- |
| Cosas que no son comida | 99 | rechazar | **96,0 %** |
| Pan fresco | 58 | publicar | 86,2 % |
| Frutas y verduras frescas | 83 | publicar | 78,3 % |
| Frutas y verduras en mal estado | 23 | bloquear | 69,6 % |
| Carne cruda, pollo y pescado | 53 | publicar | 62,3 % |
| Pan con moho | 13 | bloquear | 38,5 % |
| Latas | 21 | no juzgar | **0 %** |
| Cajas y paquetes | 30 | no juzgar | **0 %** |

![Exactitud en fotos de internet](ml/resultados/internet.png)

**El umbral de bloqueo es un compromiso.** Con 90 % la app bloquea el 66,4 % de las fotos en mal
estado y el 5,6 % de las frescas (7.149 fotos). Con 95 % bloquea solo el 57,2 % de la comida en
mal estado (3,1 % de las frescas). La versión 2 también detecta el *envejecimiento* en el 77,7 %
de las fotos envejecidas (versión 1: 4,8 %), pero en nuestras revisiones con fotos del mundo real
no devolvió esa clase, así que la tratamos con cuidado.

### Pruébalo tú: el laboratorio de 13 fotos

La pestaña **Modelo IA** (y el formulario del vendedor en modo juez) tiene 13 fotos reales de
Wikimedia Commons con lo que respondieron los dos modelos sobre esos mismos archivos. Con los
bloqueos encendidos, como en modo demo:

| Foto | Qué dicen los modelos | Qué hace WasteNot |
| --- | --- | --- |
| Verduras frescas | Vegetal 97,4 % · Fresco 99,7 % | Acepta y llena el formulario |
| Pan fresco | Panadería 97,6 % · Fresco 99,9 % | Acepta |
| Carne cruda | Proteína 89,8 % · Fresco 98,9 % | Acepta |
| Bananas muy maduras | Vegetal 90,7 % · Malo 80,6 % | Acepta, **el precio baja antes** (bajo el bloqueo de 90 %) |
| Pan duro | Panadería 97,9 % · Fresco 94,4 % | Acepta como fresco: **un fallo conocido** |
| Mandarina con moho | Vegetal 64,9 % · Malo 99,5 % | Rechaza |
| Tomate podrido | Vegetal 81,0 % · Malo 97,7 % | Rechaza |
| Pan con moho | Panadería 95,6 % · Malo 98,1 % | Rechaza |
| Perro, laptop, bicicleta, edificio | No comida 97,2 % a 99,2 % | Rechaza |
| Lata sellada | No comida 97,8 % | Rechaza: **un fallo conocido**, una lata sellada se juzga por la fecha de vencimiento |

Las fotos del laboratorio son los casos claros: el pan con moho de fotos al azar de internet solo
se detecta el 38,5 % de las veces. También puedes subir **cualquier** imagen y ver la respuesta en
vivo. Una manzana podrida que no está en el laboratorio se leyó como *fruta o verdura 98,4 %, en
mal estado 99,6 %* y se rechazó en menos
de dos segundos. Las lecturas salen de `ml/probe_samples.mjs`; las
fotos están en `public/samples/`.

**Lo que falla, y lo decimos en voz alta:**

1. **Productos envasados.** El portero conoce el 100 % de los envases de su conjunto de origen y
   *ninguno* de las 51 latas y cajas de internet: aprendió el estilo de foto de una fuente, no
   qué es un envase.
2. **Comida rechazada como "no comida"** en fotos de internet: carne cruda, pollo y pescado 34 %,
   frutas y verduras frescas 18 %, pan 9 %.
3. **Platos preparados**, que nunca vio: 17 % rechazados como no comida y 17 % bloqueados como
   en mal estado.
4. **Comida en mal estado que se cuela:** en fotos nuevas, entre el 30 % y el 72 % se publica
   igual. El pan con moho de fotos de internet se bloquea solo el 38,5 % de las veces.
5. **Cifras optimistas.** Las fotos reservadas para prueba vienen de las mismas fuentes que el
   entrenamiento, y las etiquetas de internet salen de una búsqueda y una revisión a ojo, no de
   un especialista.

Por eso los bloqueos siguen apagados. Una foto que "se ve fresca" no hace segura la comida: la
app no reemplaza la inspección ni la fecha de vencimiento. Todavía no hay pruebas con fotos de
celular tomadas en negocios reales.

El informe completo, con los CSV por foto, las matrices de confusión, la curva del umbral de
bloqueo y los límites de estas pruebas, está en [`ml/RESULTADOS.md`](ml/RESULTADOS.md) (español) y
[`ml/RESULTS.md`](ml/RESULTS.md) (inglés).

**Qué haríamos después:** reunir fotos variadas de latas y cajas de varias fuentes y reentrenar
el portero; sumar puestos de mercado, vitrinas de carnicería y platos preparados al
entrenamiento; limitar el bloqueo a las categorías que el modelo conoce (vegetales, proteínas,
panadería); y probar con fotos de celular tomadas en negocios reales antes de encender cualquier
bloqueo.

## Arquitectura

```mermaid
flowchart LR
  Navegador -- páginas y acciones del servidor --> App[App Next.js]
  App -- eventos en vivo (SSE) --> Navegador
  App --> DB[(PostgreSQL)]
  App <--> Redis[(Redis: sesiones, bloqueos, índice geo, pub/sub)]
  App --> ONNX[ONNX Runtime: portero + frescura]
  Worker[Worker: plazos, precios, avisos, donaciones] --> DB
  Worker <--> Redis
```

- **Next.js 16** (App Router), React 19, TypeScript, Tailwind 4, next-intl.
- **PostgreSQL 16** con Prisma 7 es la fuente de verdad. **Redis 7** guarda lo efímero o
  reconstruible (sesiones, bloqueos, el índice geo, pub/sub).
- **ONNX Runtime (`onnxruntime-node`) y sharp** ejecutan los dos modelos dentro de la app.
- Un **worker** hace lo que depende del reloj (vencer lotes, cambios de precio, avisos,
  donaciones automáticas), así que nada espera a que alguien abra una pantalla.
- La identidad siempre sale de la sesión. Cada acción vuelve a comprobar el rol y la propiedad, y
  los cambios de estado son actualizaciones condicionales, así que las carreras tienen un solo
  ganador.

| Carpeta | Contenido |
| --- | --- |
| `src/app` | Pantallas, acciones del servidor y rutas de API (`judge/` es el modo juez) |
| `src/components` | Interfaz compartida: marco, barra de pestañas, mapa, tarjeta de lote, entrada de foto y resultados |
| `src/lib` | Reglas de negocio, casi todas probables sin navegador |
| `src/worker` | El proceso en segundo plano |
| `messages` | Cada texto visible, en inglés y español |
| `models` | Los dos modelos ONNX y sus descripciones, más la comparación v1/v2 |
| `ml` | Scripts de datos, cuadernos de entrenamiento, resultados de las pruebas y gráficos |
| `prisma` | Esquema, migraciones, datos de demo y fotos semilla |
| `public/samples` | Las 13 fotos de prueba del laboratorio |
| `tests` | Pruebas unitarias y de integración |

## Cuentas de demo

Todos los correos terminan en `@demo.wastenot.test` y la contraseña es `demo1234`. El formulario
de ingreso ya viene lleno con una cuenta de vendedor, y cada cuenta demo está a un toque en la
página de ingreso.

| Rol | Cuentas |
| --- | --- |
| Vendedor | `espiga@`, `mesa-andina@`, `dulce-luna@`, `hotel-plaza@`, `altiplano@`, `wayra@`, `sabores-valle@`, `illimani-cafe@` (La Paz); `sunrise@`, `green-fork@`, `bluebonnet@`, `capitol-view@`, `lone-star@`, `hill-country@`, `barton@` (Austin) |
| Comprador | `sabor-de-casa@`, `los-pinos@`, `santa-rita@`, `dona-rosa@` (La Paz); `eastside@`, `southside@` (Austin) |
| Cocina comunitaria | `manos-unidas@`, `alto-solidario@` (La Paz); `community-table@`, `hope-pantry@`, `mueller-kitchen@` (Austin) |
| Sin verificar | `cafe-nuevo@`, `nuevo-amanecer@`, `zilker-cafe@` |
| Administrador | `admin@demo.wastenot.test` |

En un teléfono en la misma red Wi-Fi, abre `http://<IP del computador>:3000` (el modo juez
necesita `localhost`, así que ahí verás la app normal).

## Desarrollo

Node 22.9 o más nuevo, y Docker.

```bash
docker compose up -d db redis   # PostgreSQL en 5440, Redis en 6390
cp .env.example .env            # solo la primera vez
npm install
npm run db:deploy
npm run db:seed
npm run dev                     # la app
npm run worker                  # en otra terminal
```

Si `docker compose up` estaba corriendo, detén primero la app y el worker:
`docker compose stop app worker`.

```bash
npm test                    # 87 pruebas unitarias
npm run test:integration    # necesita la base de datos y Redis
npm run typecheck
npm run lint
```

- **Pruebas unitarias** (`tests/`): niveles de precio y precios sugeridos, cambios programados y
  promociones, validación de lotes, filtros del mercado, coincidencias y avisos a compradores,
  vales QR, reglas de acceso, validación del perfil, impacto y paneles, formatos y unidades, push
  y el service worker, seguridad de subida de imágenes, paridad de claves inglés/español, las
  lecturas de los modelos (decisiones del portero, urgencia, bloqueo) y la guía del modo juez.
- **Pruebas de integración** (`tests/integration/`, PostgreSQL y Redis reales): reservas y la
  carrera de "un lote, un comprador", pagos, la entrega completa, donaciones, avisos de "no se
  vende", programaciones, avisos a compradores, push y confianza (documentos de registro,
  aprobación, calificaciones, y un problema de recepción que sigue abierto hasta que lo resuelve
  el administrador).

Para reconstruir la página de resultados de los modelos tras cambiar `ml/RESULTADOS.md`:
`python ml/make_results_data.py`. Para leer una carpeta de fotos con ambos modelos:
`node ml/probe_samples.mjs <carpeta> <salida.json>`.

## Modo juez en un servidor público

Cada uno de los tres teléfonos necesita su propio nombre de host (las cookies pertenecen a un
host), así que en un servidor son subdominios de un mismo dominio. Con `DEMO_MODE=true` y
`APP_URL=https://demo.ejemplo.com`:

1. En el DNS, apunta `demo.ejemplo.com` **y** `*.demo.ejemplo.com` (o solo los tres nombres `seller`,
   `buyer`, `kitchen`) al servidor.
2. En el proxy inverso, envía todos a la app (puerto 3000), con HTTPS. Un certificado comodín
   (`*.demo.ejemplo.com`) cubre los cuatro con una sola entrada; Let's Encrypt lo emite con un
   desafío DNS.
3. Reinicia la app. Abre `https://demo.ejemplo.com/judge`: aparecen los tres teléfonos. Usa
   `JUDGE_DOMAIN` solo si los teléfonos deben vivir bajo un dominio distinto al de `APP_URL`.

Sin esos subdominios la página muestra el recorrido paso a paso. Usa un servidor propio para
esto: `DEMO_MODE` da a cualquier visitante ingreso con un toque a los comercios ficticios.

## Configuración

| Variable | Significado |
| --- | --- |
| `DATABASE_URL`, `REDIS_URL` | Conexiones (compose las define por ti) |
| `DEMO_MODE` | `true` carga los comercios ficticios, permite el ingreso con un toque y convierte la portada en modo juez. Nunca con datos reales |
| `APP_URL` | Dirección pública escrita dentro de los QR y los PDF. Obligatoria en producción |
| `JUDGE_DOMAIN` | Dominio cuyos subdominios alojan los tres teléfonos del modo juez en un servidor público. Por defecto, el host de `APP_URL`. Ver abajo |
| `FRESHNESS_MODEL`, `GATEKEEPER_MODEL` | Rutas a otros modelos `.onnx` (valores por defecto en `models/`). Pon el `.onnx` y su `.json` (tamaño de entrada, media/desviación, etiquetas) en `models/` |
| `UPLOADS_DIR` | Carpeta de las fotos subidas (un volumen en Docker) |
| `POSTGRES_PASSWORD`, `APP_PORT`, `DB_PORT`, `REDIS_PORT` | Ajustes de compose |

## Créditos de las fotos

Las 20 fotos semilla y las 13 fotos del laboratorio vienen de Wikimedia Commons, con sus propias
licencias. El autor, la licencia y la página de cada una están en
[`prisma/demo-photos/CREDITS.md`](prisma/demo-photos/CREDITS.md). Las fotos de prueba de internet
están listadas con sus autores en `ml/RESULTADOS.md` y `ml/resultados/fuentes_web.csv`.

## Antes de usar datos reales

- Mantén `DEMO_MODE` apagado (docker compose lo deja apagado salvo que `.env` lo encienda): las
  cuentas demo dejan entrar a cualquiera.
- Mantén apagados los bloqueos de los modelos hasta probarlos con fotos de tus propios negocios.
- Sírvelo por HTTPS y define `APP_URL` con la dirección pública. Los avisos push solo funcionan
  por HTTPS o en `localhost`, no desde un teléfono por la dirección Wi-Fi.
- Define `POSTGRES_PASSWORD` en `.env` antes de crear la base de datos por primera vez.
- Pon la app detrás de un proxy que defina `x-forwarded-for`: los límites de intentos de ingreso
  y registro distinguen a quien llama por esa cabecera.
