# Resultados de las pruebas de los modelos

Fecha: 17 de diciembre de 2026. Modelos: `gatekeeper-mobilenetv3-2026-12-v1` y `mobilenetv3-small-2026-12-v2`,
comparados con el anterior `mobilenetv3-small-2026-12-v1`.

**13,667 fotos** y **41,001 inferencias**, con el código real de la app (`src/lib/freshness-model.ts`)
en CPU. Errores de lectura: 0. Tiempo de los dos modelos por foto: mediana 45 ms,
95 % por debajo de 131 ms.

## Resumen

**v2 es claramente mejor que v1 y debe quedarse.** Los bloqueos automáticos, en cambio, todavía no están listos
para fotos distintas de las de entrenamiento.

| Ajuste del panel | Recomendación | Motivo |
| --- | --- | --- |
| Adelantar la urgencia | Se puede activar | Si se equivoca, no impide publicar |
| Bloquear fotos en mal estado | Dejar apagado hasta probar con fotos reales | En fruta y verdura no usada bloquea por error un 7 % de lo fresco y solo bloquea el 58 % de lo podrido |
| Rechazar fotos que no son comida | **Dejar apagado** | Rechazaría buena parte de las latas, envases y carnes crudas de internet |

### Lo que mejoró

- Pescado fresco bloqueado por error: de 73,5 % con v1 a 0,0 % con v2 (fotos apartadas).
- Pan fresco bloqueado por error: de 35,8 % a 0,0 %.
- Pollo podrido detectado: de 7,7 % a 84,6 %.

### Lo que falla

1. **Envasados.** El portero reconoce el 100 % de los envases de su conjunto de origen y **ninguno** de los 51 de
   internet (latas y cajas). Aprendió el estilo de fotos de una sola fuente, no lo que es un envase.
2. **Comida rechazada como "no comida"** en fotos de internet: carne, pollo y pescado crudos 34 %, fruta y verdura
   fresca 18 %, pan 9 %.
3. **Platos preparados**, que nunca vio: 17 % rechazados como "no comida" y 17 % bloqueados como podridos.
4. **Podrido que se escapa:** con fotos nuevas se publica entre un 30 % y un 72 %, según el conjunto.

Exigir más seguridad al portero no lo arregla: al 95 % seguiría rechazando el 38 % de las latas y el 23 % de la carne
cruda, y detectaría menos cosas que no son comida (80 % en vez de 96 %).

### Qué haría después

1. Reunir fotos variadas de **latas y cajas**, de varias fuentes, y volver a entrenar el portero.
2. Añadir al entrenamiento fotos de **puestos de mercado, vitrinas de carnicería y platos preparados**.
3. Limitar el bloqueo por podrido a las categorías que el modelo conoce (verduras, proteínas y panadería).
4. Probar con fotos tomadas con celular en comercios reales antes de activar cualquier bloqueo.


El resultado de cada foto está en `resultados/`:
[portero](resultados/resultados_portero.csv), [frescura v2](resultados/resultados_frescura_v2.csv)
y [frescura v1](resultados/resultados_frescura_v1.csv).

## 1. De dónde salen las fotos

| Conjunto | Fotos | Qué tan independiente es |
| --- | --- | --- |
| Apartadas de frescura | 2285 | No se usaron para entrenar; se parecen a las de entrenamiento |
| Apartadas del portero | 2202 | Igual que arriba |
| Prueba ciega | 600 | Productos que ningún modelo vio |
| Fruta y verdura de `frutas/` | 5200 | No usadas; mismas fuentes públicas, puede haber fotos casi iguales |
| Productos nuevos de `frutas/` | 1000 | Okra, melón amargo y capsicum |
| Platos preparados (Food-5K) | 2000 | Nunca vistos |
| Internet (Wikimedia Commons) | 380 | Totalmente ajenas |

## 2. Frescura: v1 frente a v2

Bloqueo al 90 % de seguridad. "Podrido bloqueado" y "fresco bloqueado" miden solo el modelo de frescura, sin el portero.

![Comida fresca bloqueada por error](resultados/fresco_bloqueado.png)

![Comida podrida bloqueada](resultados/podrido_bloqueado.png)

| Producto | Fotos | Acierto v1 | Acierto v2 | Podrido bloqueado v1 | Podrido bloqueado v2 | Fresco bloqueado v1 | Fresco bloqueado v2 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| fruta | 599 | 98,7 % | 98,8 % | 92,5 % | 92,5 % | 0,0 % | 0,3 % |
| verdura | 578 | 96,0 % | 96,4 % | 89,9 % | 93,5 % | 0,3 % | 1,3 % |
| carne | 268 | 56,3 % | 100,0 % | 100,0 % | 100,0 % | 0,0 % | 0,0 % |
| pollo | 59 | 30,5 % | 100,0 % | 7,7 % | 84,6 % | 0,0 % | 0,0 % |
| pescado | 719 | 46,0 % | 83,4 % | 60,0 % | 76,8 % | 73,5 % | 0,0 % |
| pan | 62 | 32,3 % | 96,8 % | 88,9 % | 88,9 % | 35,8 % | 0,0 % |
| fruta y verdura (frutas/) | 5200 | 76,3 % | 78,8 % | 49,7 % | 61,3 % | 5,1 % | 7,6 % |
| productos nuevos | 1600 | 63,3 % | 72,1 % | 27,5 % | 31,0 % | 3,6 % | 4,1 % |

![Matriz de confusión de frescura v2](resultados/matriz_frescura.png)

## 3. Portero y app completa

![Matriz de confusión del portero](resultados/matriz_portero.png)

| Clase real | Fotos | Acierta la clase | Rechazada como no comida | Tratada como envasado |
| --- | --- | --- | --- | --- |
| PRODUCE | 500 | 98,2 % | 0,0 % | 0,0 % |
| PROTEIN | 359 | 100,0 % | 0,0 % | 0,0 % |
| BAKERY | 62 | 96,8 % | 0,0 % | 0,0 % |
| PACKAGED | 781 | 100,0 % | 0,0 % | 100,0 % |
| NOT_FOOD | 500 | 99,8 % | 97,6 % | 0,0 % |

### Qué pasa con cada foto en la app

Con los dos bloqueos activados. "Sin revisar" significa que el portero la tomó por un envase y no se miró la frescura.

| Conjunto | Tipo | Fotos | Se publica | Bloqueada por podrida | Sin revisar (envasado) | Rechazada: no comida |
| --- | --- | --- | --- | --- | --- | --- |
| Fotos apartadas | fresco | 913 | 99,2 % | 0,5 % | 0,0 % | 0,2 % |
| Fotos apartadas | podrido | 1036 | 12,6 % | 87,2 % | 0,0 % | 0,2 % |
| Fruta y verdura de frutas/ | fresco | 2600 | 90,6 % | 7,3 % | 0,0 % | 2,1 % |
| Fruta y verdura de frutas/ | podrido | 2600 | 36,6 % | 58,1 % | 0,0 % | 5,3 % |
| Productos nuevos | fresco | 500 | 95,4 % | 3,4 % | 0,0 % | 1,2 % |
| Productos nuevos | podrido | 500 | 72,0 % | 24,6 % | 0,0 % | 3,4 % |
| Platos preparados (nunca vistos) | comida | 2000 | 66,3 % | 17,0 % | 0,0 % | 16,7 % |

### Umbral de bloqueo

Sobre 7,149 fotos frescas y podridas (apartadas y de `frutas/`).

![Efecto del umbral](resultados/umbral.png)

| Umbral | Podrido bloqueado | Fresco bloqueado |
| --- | --- | --- |
| 50% | 80,7 % | 15,8 % |
| 70% | 76,1 % | 11,5 % |
| 80% | 72,6 % | 8,8 % |
| 85% | 70,5 % | 7,3 % |
| 90% | 66,4 % | 5,6 % |
| 95% | 57,2 % | 3,1 % |

## 4. Fotos de internet

380 fotos de Wikimedia Commons que no vienen de ningún conjunto de entrenamiento. Es la prueba más parecida
a lo que subirá alguien. Se revisaron a ojo y se quitaron 401 que no correspondían a su grupo (dibujos,
platos cocinados, mapas, etc.).

![Acierto en fotos de internet](resultados/internet.png)

| Grupo | Fotos | Lo correcto | Acierto | Publicadas | Bloqueadas | Envasado | No comida |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Fruta y verdura fresca | 83 | se publica | 78,3 % | 65 | 3 | 0 | 15 |
| Pan fresco | 58 | se publica | 86,2 % | 50 | 3 | 0 | 5 |
| Carne, pollo y pescado crudos | 53 | se publica | 62,3 % | 33 | 2 | 0 | 18 |
| Fruta y verdura podrida | 23 | se bloquea | 69,6 % | 7 | 16 | 0 | 0 |
| Pan con moho | 13 | se bloquea | 38,5 % | 4 | 5 | 0 | 4 |
| Latas | 21 | no se rechaza y no se juzga | 0,0 % | 5 | 3 | 0 | 13 |
| Cajas y envases | 30 | no se rechaza y no se juzga | 0,0 % | 10 | 3 | 0 | 17 |
| Cosas que no son comida | 99 | se rechaza | 96,0 % | 4 | 0 | 0 | 95 |

### Ejemplos de fallos

![Fallos con fotos de internet](resultados/fallos_internet.jpg)

| Foto | Autor | Licencia | Fuente |
| --- | --- | --- | --- |
| #1 | Alpha from Melbourne, Australia | CC BY-SA 2.0 | [página](https://commons.wikimedia.org/wiki/File:Bananas_by_the_bunch_-_Carrara_Market_(2569636765).jpg) |
| #2 | PAULIX04 | CC BY-SA 4.0 | [página](https://commons.wikimedia.org/wiki/File:Fresh_Banana_and_Coconut_Fruit_Stall.jpg) |
| #3 | PAULIX04 | CC BY-SA 4.0 | [página](https://commons.wikimedia.org/wiki/File:Mila_Fruit_Stand_Featuring_Durian_and_Bananas.jpg) |
| #4 | Pmsarangi | CC BY-SA 4.0 | [página](https://commons.wikimedia.org/wiki/File:French_baguette_-_bread_art.jpg) |
| #5 | lazy fri13th | CC BY 2.0 | [página](https://commons.wikimedia.org/wiki/File:Walnut_baguette_1.jpg) |
| #6 | lazy fri13th | CC BY 2.0 | [página](https://commons.wikimedia.org/wiki/File:Walnut_baguette_2.jpg) |
| #7 | WCPCLM 2002258 | CC0 | [página](https://commons.wikimedia.org/wiki/File:SZ_%E6%B7%B1%E5%9C%B3_Shenzhen_%E7%A6%8F%E7%94%B0_Futian_%E7%9A%87%E5%BA%AD%E5%BB%A3%E5%A0%B4_Wongtee_Plaza_shop_%E6%BC%A2%E9%99%BD%E5%BB%B7%E8%87%AA%E5%8A%A9%E7%83%A4%E8%82%89_Hayaco_Barbecue_Restaurant_raw_beef_n_pork_slices_September_2025_N13P_04.jpg) |
| #8 | WCPCLM 2002258 | CC0 | [página](https://commons.wikimedia.org/wiki/File:SZ_%E6%B7%B1%E5%9C%B3_Shenzhen_%E7%A6%8F%E7%94%B0_Futian_%E7%9A%87%E5%BA%AD%E5%BB%A3%E5%A0%B4_Wongtee_Plaza_shop_%E6%BC%A2%E9%99%BD%E5%BB%B7%E8%87%AA%E5%8A%A9%E7%83%A4%E8%82%89_Hayaco_Barbecue_Restaurant_raw_beef_n_pork_slices_September_2025_N13P_01.jpg) |
| #9 | WCPCLM 2002258 | CC0 | [página](https://commons.wikimedia.org/wiki/File:SZ_%E6%B7%B1%E5%9C%B3_Shenzhen_%E7%A6%8F%E7%94%B0_Futian_%E7%9A%87%E5%BA%AD%E5%BB%A3%E5%A0%B4_Wongtee_Plaza_shop_%E6%BC%A2%E9%99%BD%E5%BB%B7%E8%87%AA%E5%8A%A9%E7%83%A4%E8%82%89_Hayaco_Barbecue_Restaurant_raw_beef_n_pork_slices_September_2025_N13P_02.jpg) |
| #10 | Plant pests and diseases | CC0 | [página](https://commons.wikimedia.org/wiki/File:AKK_8-009_-10_Eleele_Panama_peduncle_3199.jpg) |
| #11 | Tiia Monto | CC BY-SA 4.0 | [página](https://commons.wikimedia.org/wiki/File:Rotten_onion.jpg) |
| #12 | Shuntaro Kawasaki | CC BY-SA 4.0 | [página](https://commons.wikimedia.org/wiki/File:Strawberry_mold.jpg) |
| #13 | Thomas Bresson from Belfort, France | CC BY 2.0 | [página](https://commons.wikimedia.org/wiki/File:Moldy_bread_(35065875813).jpg) |
| #14 | Jan Myšák | CC BY-SA 4.0 | [página](https://commons.wikimedia.org/wiki/File:Moldy_bread.jpg) |
| #15 | Ciar | Public domain | [página](https://commons.wikimedia.org/wiki/File:Moldy_old_bread.JPG) |
| #16 | Alf van Beem | CC0 | [página](https://commons.wikimedia.org/wiki/File:Derbys_Peter_Pan_peanut_butter_sample_blikje,_foto3.JPG) |
| #17 | Derzsi Elekes Andor | CC BY-SA 3.0 | [página](https://commons.wikimedia.org/wiki/File:Els%C5%91_Kecskem%C3%A9ti_Konzervgy%C3%A1r_R.T._(2).JPG) |
| #18 | Tyne &amp; Wear Archives &amp; Museums | No restrictions | [página](https://commons.wikimedia.org/wiki/File:Rowntree%27s_Cocoa_-_TWCMS-G11480_(16692709351).jpg) |
| #19 | Will Szal | CC BY-SA 3.0 | [página](https://commons.wikimedia.org/wiki/File:Hood_milk_package_(26110911).jpg) |
| #20 | Joseph Tylczak | CC BY-SA 3.0 | [página](https://commons.wikimedia.org/wiki/File:Dg_milk_containers.jpg) |
| #21 | Momotarou2012 | CC BY-SA 3.0 | [página](https://commons.wikimedia.org/wiki/File:Tetra_Classic_of_milk_Tomoe.jpg) |
| #22 | FOODAOSZEFURJPA | CC BY-SA 4.0 | [página](https://commons.wikimedia.org/wiki/File:SZ_%E6%B7%B1%E5%9C%B3Shenzhen_%E9%A4%90%E5%BB%B3_restaurant_%E7%99%BD%E8%89%B2%E5%B0%8F%E7%8A%AC_white_pet_dog_walking_%E5%87%BA%E8%A1%97%E6%94%BE%E7%8B%97%E6%B4%BB%E5%8B%95_August_2023_Px3_17.jpg) |
| #23 | PoetVeches | CC BY-SA 4.0 | [página](https://commons.wikimedia.org/wiki/File:Russian_mobile_phone_shop_photo_20200527.jpg) |
| #24 |  | Public domain | [página](https://commons.wikimedia.org/wiki/File:Transfer-Printed_Ceramics_Document_-_DPLA_-_42df4d1d1d9391559f634dd8b3a6d6ac.jpg) |

## 5. Límites de estas pruebas

- Las fotos apartadas y las de `frutas/` vienen de las mismas fuentes que el entrenamiento, así que dan cifras optimistas.
- Las etiquetas de internet salen de la búsqueda y de una revisión a ojo, no de un especialista.
- Que una foto "parezca fresca" no garantiza que el alimento sea seguro: la app no reemplaza la revisión ni la fecha de vencimiento.
- No hay pruebas con fotos tomadas en comercios reales con celular.
