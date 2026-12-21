# WasteNot

*[Read it in English](README.md)*

**Una red B2B en tiempo real que rescata excedentes de comida.** Una panadería, un
restaurante o un hotel publica un lote que hoy no va a usar. Las cocinas cercanas lo
ven en un mapa, lo reservan y la entrega se valida con un código QR. Dos modelos de IA
leen la foto de cada lote: qué muestra la foto y qué tan fresca se ve la comida. Todo es
sin papel y la interfaz está en inglés (por defecto) y en español.

Hecho para **Arbiter Hacks V1, Theme Track "Rethinking Waste"**.

| Mercado (marco de teléfono) | Modo web | Publicar un lote, con el resultado de la IA |
| --- | --- | --- |
| ![Mercado](screenshots/market.png) | ![Modo web](screenshots/web-mode.png) | ![Publicar un lote](screenshots/publish-ai.png) |

| Lote | Impacto | Resultados de la IA y laboratorio de fotos |
| --- | --- | --- |
| ![Lote](screenshots/lot.png) | ![Impacto](screenshots/impact.png) | ![Laboratorio de IA](screenshots/ia-lab.png) |

## Contenido

1. [El problema del desperdicio y cómo lo medimos](#el-problema-del-desperdicio-y-cómo-lo-medimos)
2. [Levantarlo](#levantarlo)
3. [Probar el flujo completo](#probar-el-flujo-completo)
4. [Funcionalidades](#funcionalidades)
5. [Los modelos de IA](#los-modelos-de-ia)
6. [Qué probamos y qué encontramos](#qué-probamos-y-qué-encontramos)
7. [Pruebas automáticas](#pruebas-automáticas)
8. [Arquitectura](#arquitectura)
9. [Desarrollo](#desarrollo)
10. [Configuración](#configuración)
11. [Créditos de las fotos](#créditos-de-las-fotos)
12. [Antes de usarlo con datos reales](#antes-de-usarlo-con-datos-reales)

## El problema del desperdicio y cómo lo medimos

Cerca de un tercio de los alimentos que se producen en el mundo se pierde o se
desperdicia (FAO). Buena parte de ese excedente está en perfecto estado: el pan de esta
mañana, las verduras cortadas para un almuerzo que tuvo menos clientes, la carne
porcionada de un banquete. Se tira porque el negocio que lo tiene y la cocina que lo
necesita no se encuentran antes de que caduque, y porque nadie tiene tiempo de organizarlo.

WasteNot cierra esa brecha con un mercado corto y con reloj. El precio de un lote baja
a medida que se cierra su ventana de recojo, un lote que no se vende pasa a ser una
donación gratuita para comedores comunitarios verificados, y cada intercambio queda
registrado: el efecto se mide, no se estima después. Por cada intercambio completado la
app guarda:

| Medida | Cómo se calcula |
| --- | --- |
| **Comida rescatada (kg)** | Peso del lote en la entrega, separado en vendido y donado |
| **CO₂e evitado (kg)** | kg rescatados × el factor de emisión de su categoría (`src/lib/impact.ts`): verduras 0,53, proteínas (pollo) 9,87, lácteos 3,15, panadería 1,57, bases preparadas 2,09 kg CO₂e por kg. De Poore y Nemecek (2018), Science, según [Our World in Data](https://ourworldindata.org/grapher/ghg-per-kg-poore). Es una estimación, no una medición |
| **Raciones equivalentes** | kg rescatados ÷ 0,42 kg por ración, el factor que recomienda [WRAP](https://wrap.ngo/resources/guide/reporting-amounts-food-surplus-redistributed-weight-and-meal-equivalents-wrap) para excedentes redistribuidos |
| **Dinero recuperado / ahorrado** | Lo que recupera el vendedor y lo que ahorra el comprador frente al precio de referencia. No incluye el costo de envío: paga transporte, no comida |
| **Tasa de rescate** | De la comida publicada que ya cerró, la parte (en kg) que se entregó en vez de caducar |
| **Tiempo hasta la reserva** | Promedio entre la publicación y la reserva del comprador |
| **Parte del propio desperdicio** | Cada vendedor puede anotar cuánto desperdicia por semana; el perfil muestra qué parte rescató en los últimos 30 días |

La pantalla **Impacto** muestra estas cifras para toda la red, para el comercio que
entró, como CSV y PDF mensual, y cita la fuente de cada factor. La base de demostración
trae un historial de 28 intercambios terminados para que estas cifras nunca estén vacías.

## Levantarlo

Hace falta Docker.

```bash
cp .env.example .env     # en Windows: copy .env.example .env
docker compose up --build
```

Abre <http://localhost:3000>. La app abre en **inglés** para todos; el interruptor
`ES | EN` del encabezado cambia el idioma y se recuerda. Estado:
<http://localhost:3000/api/health>.

El primer arranque crea los datos de demostración (solo con `DEMO_MODE=true`, que
`.env.example` activa):

- **30 comercios ficticios** en La Paz (Bolivia) y Austin (Texas): panaderías,
  restaurantes, hoteles, caterings, cocinas ocultas, cafés, comedores y cocinas
  comunitarias. Tres aún no están verificados, para que el administrador tenga qué aprobar.
- **Unos 30 lotes en venta** con fotos reales (20 fotos de Wikimedia Commons).
- **28 intercambios terminados**, 8 de ellos donaciones, con notas de compra,
  calificaciones, registros de impacto y 18 favoritos, para que el impacto, las notas
  y la reputación tengan contenido.

La interfaz está pensada para usarse como una app de celular. En la computadora se
dibuja dentro de un marco de teléfono; en el celular ocupa toda la pantalla con una
barra de pestañas abajo. El botón de arriba a la derecha, en la computadora, cambia
entre **Modo celular** (el marco) y **Modo web** (página ancha con menú lateral, el mapa
junto a la lista). Desde un celular en la misma red Wi-Fi: `http://<IP de la PC>:3000`.

## Probar el flujo completo

El formulario de ingreso ya viene escrito con una cuenta de vendedor (`espiga@`) y la
contraseña de demo es `demo1234`: pulsa **Sign in**. También se entra con un toque en
cualquiera de las cuentas de demo que aparecen debajo. Todos los correos terminan en
`@demo.wastenot.test`.

| Rol | Cuentas |
| --- | --- |
| Vendedor | `espiga@`, `mesa-andina@`, `dulce-luna@`, `hotel-plaza@`, `altiplano@`, `wayra@`, `sabores-valle@`, `illimani-cafe@` (La Paz); `sunrise@`, `green-fork@`, `bluebonnet@`, `capitol-view@`, `lone-star@`, `hill-country@`, `barton@` (Austin) |
| Comprador | `sabor-de-casa@`, `los-pinos@`, `santa-rita@`, `dona-rosa@` (La Paz); `eastside@`, `southside@` (Austin) |
| Comedor comunitario | `manos-unidas@`, `alto-solidario@` (La Paz); `community-table@`, `hope-pantry@`, `mueller-kitchen@` (Austin) |
| Sin verificar | `cafe-nuevo@`, `nuevo-amanecer@`, `zilker-cafe@` |
| Administrador | `admin@demo.wastenot.test` |

Con dos navegadores (o una ventana normal y otra privada) se ven los dos lados.

1. **Publicar un lote.** El vendedor cae directo en *Post a lot*. Sube una imagen (o
   arrástrala, o usa la cámara), o toca una de las 13 fotos de prueba. Los dos modelos la
   leen al instante y la pantalla muestra lo que ve la IA: qué es, qué tan fresca se ve y
   si la foto se **aceptaría o se rechazaría**. Categoría, estado y nombre se llenan con
   la foto, y la demo agrega cantidades y precios de ejemplo para enviar el formulario con
   pocos toques.
2. **Reservar.** El comprador encuentra el lote en el mapa (el más cercano primero, el
   lote más urgente destacado sobre el mapa) y lo reserva.
3. **Pagar.** El comprador sube un comprobante de pago (imagen o PDF); el vendedor lo confirma.
4. **Entregar.** El vendedor lee el QR del comprador con la cámara desde la app, o escribe
   el código corto. La entrega incluye control de temperatura y revisión de recepción.
5. **Listo.** Ambos reciben la nota de compra digital y suben los contadores de impacto.
6. **Ver la IA.** La pestaña **AI model** muestra todas las mediciones, un laboratorio de
   fotos y una caja para probar cualquier imagen con los modelos en vivo.

Los lotes de demo tienen plazos cortos a propósito. A los pocos minutos de cargarlos
empiezan una promoción y un cambio de precio programado, al vendedor le avisan que un
lote no se vende y otro pasa a donación. Para empezar de nuevo:

```bash
docker compose exec app npm run demo:reset
```

El administrador tiene el mismo botón en pantalla.

## Funcionalidades

### Publicar un lote

- **Primero la foto.** Los modelos la leen apenas se elige (ver [los modelos de IA](#los-modelos-de-ia))
  y llenan categoría, estado del producto, conservación y nombre. Lo que una foto no
  muestra (cantidad, precios, alérgenos, horas) nunca se adivina.
- Categorías: vegetales frescos, proteínas, lácteos, panadería y preparaciones base.
  Unidades en kg o lb, litros o unidades; tipo y temperatura de conservación; alérgenos
  (el vendedor debe marcar «ninguno» de forma explícita); estado (crudo, preparado,
  envasado de fábrica); cuándo se preparó y el límite «consumir antes de».
- **Precio sugerido** según la categoría, el tiempo que queda y lo que se vendió antes.
  El vendedor decide.
- **Modos de precio:** fijo, o que baje solo hasta un piso que fija el vendedor. Tres
  niveles de precio (normal, flash, última hora) siguen la ventana de recojo.
- **Cambios programados y promociones**, y una **alerta de «no se vende»** (al 50 % y 80 %
  de la ventana por defecto) con un precio menor a un toque.
- Repetir un lote anterior con un toque.

### Mercado y reservas

- **Mapa y lista en vivo** (Leaflet + OpenStreetMap), actualizados por eventos del
  servidor. Filtros: categoría, distancia, precio máximo, solo con envío. Orden por
  **más cercano** (por defecto) o más urgente; el vendedor más cercano lleva un anillo en
  el mapa y una tarjeta muestra el **lote más urgente** (o el que tocaste).
- La rueda del mouse baja la página; el mapa solo hace zoom con **Ctrl + rueda**.
- Un lote queda **retenido para un comprador mientras confirma**, así nunca se vende dos veces.
- Recojo o envío (el vendedor fija un radio y un costo).
- **Donaciones:** la comida que no se vende va, gratis, a comedores comunitarios verificados cercanos.

### Entrega, notas de compra y confianza

- **Vale con QR** que se lee con la cámara del celular, o código corto. Ficha de
  inocuidad, control de temperatura y revisión de recepción con foto; un problema
  reportado queda abierto hasta que el administrador lo resuelve.
- **Nota de compra** (no es factura) en PDF con enlace público de verificación.
- **Registro con licencia sanitaria, aprobación del administrador** y calificaciones
  mutuas (exactitud del peso, estado sanitario, puntualidad), que forman la reputación del vendedor.
- Los pagos ocurren fuera de la app: el comprador sube el comprobante y el vendedor lo confirma.

### Alertas

- Los compradores se enteran de los lotes que les convienen (distancia, tipo de cocina,
  qué compran), con el motivo, y pueden seguir a vendedores.
- Toda alerta puede llegar también al dispositivo con la app cerrada (**web push**).

### Impacto

- Comida rescatada, CO₂e evitado, raciones, dinero recuperado y ahorrado, tasa de rescate
  y tiempo hasta la reserva, para la red y para cada comercio, con CSV y PDF mensual.

### Interfaz

- Inglés por defecto y español a un toque (todos los textos están en `messages/en.json` y
  `messages/es.json`, y una prueba verifica que tengan las mismas claves).
- Diseño pensado para celular, con **modo web** para escritorio; unidades métricas o
  imperiales; moneda y zona horaria propias de cada comercio.
- Modo demo: cuentas de un toque, datos con historial y botón para reiniciar.

### Administrador

- Aprueba o rechaza registros, resuelve disputas, reinicia la demo, prueba fotos con los
  modelos y elige qué pueden hacer los modelos (abajo).

## Los modelos de IA

Los dos modelos corren **dentro del propio servidor de la app**, con ONNX Runtime en CPU.
Ninguna foto sale de la máquina ni se envía a un servicio externo. Juntos tardan una
mediana de **45 ms por foto** (95 % por debajo de 131 ms).

| | Portero | Frescura |
| --- | --- | --- |
| Archivo | `models/gatekeeper.onnx` + `.json` | `models/freshness.onnx` + `.json` |
| Versión | `gatekeeper-mobilenetv3-2026-12-v1` | `mobilenetv3-small-2026-12-v2` |
| Pregunta | ¿Qué muestra la foto? | ¿Qué tan fresca se ve la comida? |
| Clases | `PRODUCE`, `PROTEIN`, `BAKERY`, `PACKAGED`, `NOT_FOOD` | `FRESH`, `AGING`, `SPOILED` |
| Red | MobileNetV3-small, 224 × 224, media/desvío de ImageNet | MobileNetV3-small, 224 × 224, media/desvío de ImageNet |
| Entrenamiento | `ml/train_dos_modelos_colab.ipynb`: AdamW, lr 3e-4 con decaimiento coseno, 12 épocas | El mismo cuaderno, más una v1 para comparar |

**Datos de entrenamiento** (todos públicos; los scripts quitan fotos casi repetidas):
conjuntos de frescura de pollo, pescado, pan, carne y frutas y verduras, con ejemplos
frescos y podridos; Food-5K (comida / no comida) y Grocery Store Dataset (envasados). Los
scripts que arman los conjuntos son `ml/prepare_dataset.py`, `ml/prepare_two_models.py` y
`ml/prepare_v3.py`. Las fotos de entrenamiento no están en el repositorio.

**Cómo se usa una foto** (`src/lib/freshness-model.ts`, `src/lib/freshness.ts`):

1. Mira primero el **portero**. Si está al menos 85 % seguro de que no es comida, la foto
   puede rechazarse. Si está al menos 70 % seguro de que es un envase cerrado, la
   frescura *no* se juzga (manda la fecha de vencimiento, no el aspecto).
2. Solo la comida abierta pasa al **modelo de frescura**, que da una probabilidad para
   fresco, madurando y deteriorado.
3. Si el portero está al menos 60 % seguro de una categoría, se llena el formulario:
   categoría, estado, conservación y nombre. Nunca alérgenos, cantidades, precios ni fechas.
4. Un modelo que falla nunca detiene a un vendedor: el lote se publica sin lectura.

**Lo que controla el administrador** (todo apagado por defecto, en un panel):

| Ajuste | Efecto |
| --- | --- |
| Adelantar la urgencia | Un lote que se ve madurando o deteriorado baja de nivel de precio antes, y los compradores reciben el aviso «conviene usarlo pronto» |
| Bloquear fotos en mal estado | Rechaza la foto de comida que parece deteriorada por encima de una seguridad elegida (50–99 %) |
| Rechazar fotos que no son comida | Rechaza las fotos que el portero ve con seguridad como no comida |

El panel del administrador y la pestaña **AI model** tienen un probador: elige o sube una
imagen y mira todas las probabilidades. En **modo demo** los bloqueos están activados,
para que una foto podrida o que no es comida se rechace a la vista; para uso real, mira la
recomendación de abajo.

Para usar otros modelos, pon el `.onnx` y su `.json` (tamaño de entrada, media/desvío,
etiquetas) en `models/`, o apunta `FRESHNESS_MODEL` / `GATEKEEPER_MODEL` a ellos.

## Qué probamos y qué encontramos

Todo esto está escrito, con los CSV por foto y los gráficos, en
[`ml/RESULTADOS.md`](ml/RESULTADOS.md), y se muestra en la app en la pestaña **AI model**.
La prueba corrió el código real de la app (`src/lib/freshness-model.ts`) sobre **13.667
fotos y 41.001 inferencias**, con 0 errores de lectura.

### De dónde salen las fotos de prueba

| Conjunto | Fotos | Qué tan independiente es |
| --- | --- | --- |
| Apartadas de frescura | 2.285 | No se usaron para entrenar; se parecen a las de entrenamiento |
| Apartadas del portero | 2.202 | Igual |
| Prueba ciega | 600 | Productos que ningún modelo vio |
| Fruta y verdura (carpeta aparte) | 5.200 | No usadas para entrenar; mismas fuentes públicas, puede haber fotos casi iguales |
| Productos nuevos (okra, melón amargo, capsicum) | 1.000 | Productos nunca vistos |
| Platos preparados (Food-5K) | 2.000 | Nunca vistos |
| **Internet (Wikimedia Commons)** | **380** | **Totalmente ajenas.** Lo más parecido a lo que subirá un usuario real. Se revisaron a ojo y se quitaron 401 fotos que no correspondían a su grupo (dibujos, platos cocinados, mapas) |

### Modelo de frescura: versión 1 frente a versión 2

Bloqueo al 90 % de seguridad. «Podrido bloqueado» es bueno, «fresco bloqueado» es un error.

| Producto | Fotos | Acierto v1 → v2 | Podrido bloqueado v1 → v2 | Fresco bloqueado v1 → v2 |
| --- | --- | --- | --- | --- |
| Fruta | 599 | 98,7 → 98,8 % | 92,5 → 92,5 % | 0,0 → 0,3 % |
| Verdura | 578 | 96,0 → 96,4 % | 89,9 → 93,5 % | 0,3 → 1,3 % |
| Carne | 268 | 56,3 → **100,0 %** | 100,0 → 100,0 % | 0,0 → 0,0 % |
| Pollo | 59 | 30,5 → **100,0 %** | 7,7 → **84,6 %** | 0,0 → 0,0 % |
| Pescado | 719 | 46,0 → **83,4 %** | 60,0 → 76,8 % | **73,5 → 0,0 %** |
| Pan | 62 | 32,3 → **96,8 %** | 88,9 → 88,9 % | **35,8 → 0,0 %** |
| Fruta y verdura (carpeta aparte) | 5.200 | 76,3 → 78,8 % | 49,7 → 61,3 % | 5,1 → 7,6 % |
| Productos nuevos | 1.600 | 63,3 → 72,1 % | 27,5 → 31,0 % | 3,6 → 4,1 % |

![Comida fresca bloqueada por error](ml/resultados/fresco_bloqueado.png)
![Comida podrida bloqueada](ml/resultados/podrido_bloqueado.png)
![Matriz de confusión de frescura, v2](ml/resultados/matriz_frescura.png)

En las fotos apartadas, la versión 2 además detecta **madurando** en el 77,7 % de las
fotos que lo son (versión 1: 4,8 %), ver [`models/comparacion_v1_v2.md`](models/comparacion_v1_v2.md).
En nuestras pruebas puntuales con fotos del mundo real no devolvió `AGING`, así que esa
clase hay que tomarla con cuidado.

### Portero

| Clase real | Fotos | Acierta la clase | Rechazada como no comida | Tratada como envasado |
| --- | --- | --- | --- | --- |
| Fruta/verdura | 500 | 98,2 % | 0,0 % | 0,0 % |
| Proteína | 359 | 100,0 % | 0,0 % | 0,0 % |
| Panadería | 62 | 96,8 % | 0,0 % | 0,0 % |
| Envasado | 781 | 100,0 % | 0,0 % | 100,0 % |
| No comida | 500 | 99,8 % | 97,6 % | 0,0 % |

![Matriz de confusión del portero](ml/resultados/matriz_portero.png)

### La app completa, foto por foto

Con los dos bloqueos activados.

| Conjunto | Tipo | Fotos | Se publica | Bloqueada por podrida | Rechazada: no comida |
| --- | --- | --- | --- | --- | --- |
| Apartadas | fresco | 913 | 99,2 % | 0,5 % | 0,2 % |
| Apartadas | podrido | 1.036 | 12,6 % | 87,2 % | 0,2 % |
| Fruta y verdura (carpeta aparte) | fresco | 2.600 | 90,6 % | 7,3 % | 2,1 % |
| Fruta y verdura (carpeta aparte) | podrido | 2.600 | 36,6 % | 58,1 % | 5,3 % |
| Productos nuevos | fresco | 500 | 95,4 % | 3,4 % | 1,2 % |
| Productos nuevos | podrido | 500 | 72,0 % | 24,6 % | 3,4 % |
| Platos preparados (nunca vistos) | comida | 2.000 | 66,3 % | 17,0 % | 16,7 % |

### Umbral de bloqueo

Sobre 7.149 fotos frescas y podridas:

| Umbral | Podrido bloqueado | Fresco bloqueado |
| --- | --- | --- |
| 50 % | 80,7 % | 15,8 % |
| 70 % | 76,1 % | 11,5 % |
| 80 % | 72,6 % | 8,8 % |
| 85 % | 70,5 % | 7,3 % |
| 90 % | 66,4 % | 5,6 % |
| 95 % | 57,2 % | 3,1 % |

![Efecto del umbral](ml/resultados/umbral.png)

### Fotos de internet (la prueba honesta)

| Grupo | Fotos | Lo correcto | Acierto | Publicadas | Bloqueadas | No comida |
| --- | --- | --- | --- | --- | --- | --- |
| Fruta y verdura fresca | 83 | se publica | 78,3 % | 65 | 3 | 15 |
| Pan fresco | 58 | se publica | 86,2 % | 50 | 3 | 5 |
| Carne, pollo y pescado crudos | 53 | se publica | 62,3 % | 33 | 2 | 18 |
| Fruta y verdura podrida | 23 | se bloquea | 69,6 % | 7 | 16 | 0 |
| Pan con moho | 13 | se bloquea | 38,5 % | 4 | 5 | 4 |
| Latas | 21 | no se rechaza ni se juzga | **0,0 %** | 5 | 3 | 13 |
| Cajas y envases | 30 | no se rechaza ni se juzga | **0,0 %** | 10 | 3 | 17 |
| Cosas que no son comida | 99 | se rechaza | 96,0 % | 4 | 0 | 95 |

![Acierto en fotos de internet](ml/resultados/internet.png)
![Ejemplos de fallos](ml/resultados/fallos_internet.jpg)

### El laboratorio de fotos en la app

La pestaña **AI model** tiene 13 fotos reales (Wikimedia Commons) con lo que respondieron
ambos modelos sobre esos mismos archivos: 3 frescas (verduras, pan, carne cruda), 2 medio
podridas (bananas muy maduras, pan duro), 3 podridas (clementina con moho, tomate podrido,
pan con moho), 4 que no son comida (perro, computadora, bicicleta, edificio) y 1 lata
cerrada. Dos están **marcadas a propósito como falla conocida**: el pan duro (el modelo
dice fresco, 94 %) y la lata (la toma por no comida). Cualquiera puede además subir una
imagen para probarla en vivo. Las lecturas salen de `ml/probe_samples.mjs`; las fotos están
en `public/samples/`.

### Veredicto

**La versión 2 es claramente mejor que la 1 y se queda.** Los bloqueos automáticos todavía
no están listos para fotos distintas de las de entrenamiento.

| Ajuste del panel | Recomendación | Motivo |
| --- | --- | --- |
| Adelantar la urgencia | Se puede activar | Si se equivoca, no impide publicar |
| Bloquear fotos en mal estado | Dejar apagado hasta probar con fotos reales | En fruta y verdura no usada bloquea por error un 7 % de lo fresco y solo atrapa el 58 % de lo podrido |
| Rechazar fotos que no son comida | **Dejar apagado** | Rechazaría buena parte de las latas, envases y carnes crudas de internet |

**Lo que mejoró:** el pescado fresco bloqueado por error bajó de 73,5 % a 0,0 %, el pan
fresco de 35,8 % a 0,0 %, y el pollo podrido detectado subió de 7,7 % a 84,6 %.

**Lo que falla:**

1. **Envasados.** El portero reconoce el 100 % de los envases de su conjunto de origen y
   *ninguno* de los 51 de internet (latas y cajas): aprendió el estilo de fotos de una sola
   fuente, no lo que es un envase.
2. **Comida rechazada como «no comida»** en fotos de internet: carne, pollo y pescado
   crudos 34 %, fruta y verdura fresca 18 %, pan 9 %.
3. **Platos preparados**, que nunca vio: 17 % rechazados como no comida y 17 % bloqueados como podridos.
4. **Podrido que se escapa:** con fotos nuevas se publica entre un 30 % y un 72 %.

Exigir más seguridad al portero no lo arregla: al 95 % seguiría rechazando el 38 % de las
latas y el 23 % de la carne cruda, y detectaría menos fotos que no son comida (80 % en vez de 96 %).

**Qué haríamos después:** reunir fotos variadas de latas y cajas de varias fuentes y volver
a entrenar el portero; añadir al entrenamiento puestos de mercado, vitrinas de carnicería y
platos preparados; limitar el bloqueo a las categorías que el modelo conoce (verduras,
proteínas y panadería); y probar con fotos tomadas con celular en comercios reales antes de
activar cualquier bloqueo.

### Límites de estas pruebas

- Las fotos apartadas y las de la carpeta de fruta y verdura vienen de las mismas fuentes
  que el entrenamiento, así que sus cifras son optimistas.
- Las etiquetas de internet salen de la búsqueda y de una revisión a ojo, no de un especialista.
- Que una foto «parezca fresca» no vuelve segura la comida: la app no reemplaza la
  revisión ni la fecha de vencimiento.
- No hay pruebas con fotos tomadas con celular en comercios reales.

## Pruebas automáticas

```bash
npm test                    # 75 pruebas unitarias
npm run test:integration    # necesita la base de datos y Redis
npm run typecheck
npm run lint
```

- **Unitarias** (`tests/`): niveles y precios sugeridos, cambios programados y promociones,
  validación de lotes, filtros del mercado, coincidencias y alertas de compradores, vales
  QR, reglas de acceso, validación del perfil, impacto y paneles, formatos y unidades, push
  y el service worker, seguridad de las imágenes subidas (tipo por contenido, tamaño,
  rutas), paridad de claves inglés/español y las lecturas de los modelos (decisiones del
  portero, urgencia, bloqueo).
- **De integración** (`tests/integration/`, con PostgreSQL y Redis reales): reservas y la
  carrera «un lote, un comprador», pagos, la entrega completa, donaciones, alertas de «no
  se vende», programaciones, alertas a compradores, push y confianza (documentos del
  registro, aprobación, calificaciones, y un problema de recepción que sigue abierto hasta
  que el administrador lo resuelve).

## Arquitectura

```mermaid
flowchart LR
  Browser -- pages and server actions --> App[Next.js app]
  App -- live events (SSE) --> Browser
  App --> DB[(PostgreSQL)]
  App <--> Redis[(Redis: sessions, locks, geo index, pub/sub)]
  App --> ONNX[ONNX Runtime: gatekeeper + freshness]
  Worker[Worker: time limits, prices, alerts, donations] --> DB
  Worker <--> Redis
```

- **Next.js 16** (App Router), React 19, TypeScript, Tailwind 4, next-intl.
- **PostgreSQL 16** con Prisma 7 es la fuente de verdad. **Redis 7** guarda lo efímero o
  reconstruible (sesiones, candados, índice geográfico, pub/sub).
- **ONNX Runtime (`onnxruntime-node`) y sharp** corren los dos modelos dentro de la app.
- Un **worker** hace lo que depende del reloj (vencer lotes, cambios de precio, alertas,
  donaciones automáticas), para que nada espere a que alguien abra una pantalla.
- La identidad sale siempre de la sesión. Cada acción vuelve a comprobar rol y propiedad,
  y los cambios de estado son actualizaciones condicionales: las carreras tienen un solo ganador.

| Carpeta | Contenido |
| --- | --- |
| `src/app` | Pantallas, acciones del servidor y rutas de API |
| `src/components` | Interfaz compartida: marco, barra de pestañas, mapa, tarjeta de lote, entrada de foto y resultados |
| `src/lib` | Reglas del negocio, casi todas probables sin navegador |
| `src/worker` | El proceso en segundo plano |
| `messages` | Todos los textos visibles, en inglés y español |
| `models` | Los dos modelos ONNX y su descripción, más la comparación v1/v2 |
| `ml` | Scripts de datos, cuadernos de entrenamiento, resultados de las pruebas y gráficos |
| `prisma` | Esquema, migraciones, datos de demo y sus fotos |
| `public/samples` | Las 13 fotos de prueba del laboratorio |
| `tests` | Pruebas unitarias y de integración |

## Desarrollo

Node 22.9 o superior, y Docker.

```bash
docker compose up -d db redis   # PostgreSQL en 5440, Redis en 6390
cp .env.example .env            # solo la primera vez
npm install
npm run db:deploy
npm run db:seed
npm run dev                     # la app
npm run worker                  # en otra terminal
```

Si `docker compose up` estaba corriendo, detén antes la app y el worker:
`docker compose stop app worker`.

Para rehacer la pantalla de resultados tras cambiar `ml/RESULTADOS.md`:
`python ml/make_results_data.py`. Para leer una carpeta de fotos con ambos modelos:
`node ml/probe_samples.mjs <carpeta> <salida.json>`.

## Configuración

| Variable | Significado |
| --- | --- |
| `DATABASE_URL`, `REDIS_URL` | Conexiones (compose las pone solo) |
| `DEMO_MODE` | `true` crea los comercios ficticios y permite entrar con un toque. Nunca con datos reales |
| `APP_URL` | Dirección pública escrita dentro de los QR y PDF. Obligatoria en producción |
| `FRESHNESS_MODEL`, `GATEKEEPER_MODEL` | Rutas a otros modelos `.onnx` (por defecto, los de `models/`) |
| `UPLOADS_DIR` | Carpeta de las fotos subidas (un volumen en Docker) |
| `POSTGRES_PASSWORD`, `APP_PORT`, `DB_PORT`, `REDIS_PORT` | Ajustes de compose |

## Créditos de las fotos

Las 20 fotos del seed y las 13 del laboratorio vienen de Wikimedia Commons, con sus
propias licencias. Autor, licencia y página de cada una están en
[`prisma/demo-photos/CREDITS.md`](prisma/demo-photos/CREDITS.md). Las fotos de internet de
la prueba están con sus autores en `ml/RESULTADOS.md` y `ml/resultados/fuentes_web.csv`.

## Antes de usarlo con datos reales

- Dejar `DEMO_MODE` apagado (docker compose lo hace salvo que `.env` lo active): las cuentas de demo dejan entrar a cualquiera.
- Dejar apagados los bloqueos de los modelos hasta probarlos con fotos de tus propios
  comercios (ver el veredicto de arriba).
- Servirlo con HTTPS y poner la dirección pública en `APP_URL`. Los avisos al dispositivo
  solo funcionan con HTTPS o en `localhost`, así que no desde un celular por la dirección Wi-Fi.
- Poner `POSTGRES_PASSWORD` en `.env` antes de crear la base por primera vez.
- Ponerlo detrás de un proxy que ponga `x-forwarded-for`: los límites de intentos de
  ingreso y registro distinguen a quien llama por esa cabecera.
