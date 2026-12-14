# WasteNot

Red B2B de rescate de insumos en tiempo real (Arbiter Hacks V1).
El avance está en [plan_por_fases_wastenot.md](plan_por_fases_wastenot.md).

## Levantar todo con Docker

```bash
docker compose up --build
```

Abre <http://localhost:3000>. El estado se ve en <http://localhost:3000/api/health>.

## Cuentas de demo

En <http://localhost:3000/login> se entra con un toque a comercios ficticios de
La Paz y Austin. También con correo y contraseña, por ejemplo
`espiga@demo.wastenot.test` (vendedor) o `sabor-de-casa@demo.wastenot.test`
(comprador). La contraseña de todas es `demo1234`.

Solo existen con `DEMO_MODE=true`. Con datos reales hay que ponerlo en `false`
antes de crear la base.

## Probar desde el celular

Con el celular en la misma red Wi-Fi, abre `http://<IP-de-la-PC>:3000`
(la IP sale con `ipconfig`). La cámara se abre al tocar "Tomar foto".

Las fotos se guardan en la carpeta `uploads/` en desarrollo y en el volumen
`uploads` en Docker.

## Desarrollo

Necesita Node 22.9 o superior y Docker.

```bash
docker compose up -d db redis   # PostgreSQL en 5440, Redis en 6390
cp .env.example .env            # solo la primera vez
npm install
npm run db:deploy               # aplica las migraciones
npm run db:seed                 # crea las cuentas de demo
npm run dev                     # la app
npm run worker                  # en otra terminal
```

Si ya estaba corriendo `docker compose up`, apaga antes la app y el worker:
`docker compose stop app worker`.

## Comprobaciones

```bash
npm test
npm run typecheck
npm run lint
```

## Volver a un paso anterior

Cada paso es un commit y cada fase terminada tiene una etiqueta (`fase-0`, `fase-1`...).

```bash
git log --oneline            # ver los pasos
git switch --detach <id>     # mirar el proyecto como estaba
git switch main              # volver a lo último
git revert <id>              # deshacer un paso sin perder el historial
```

El código vuelve atrás, pero la base de datos no. Para empezarla de cero:
`docker compose down -v` (borra los datos locales de WasteNot).
