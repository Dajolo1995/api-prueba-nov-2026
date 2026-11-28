# 02 · Servidor base

- **Herramienta:** Claude → Claude Code.
- **Objetivo:** servidor funcionando con configuración validada, conexión a PostgreSQL, CORS abierto (decisión mía), validación global, filtro de errores y un endpoint de prueba `GET /api/prueba`.
- **Decisión mía:** no usar prefijo global `/api`, para que las rutas coincidan con las del PDF (`/products`, `/auth/login`).
- **Revisión:** el agente encontró que el proyecto seguía con Yarn Plug'n'Play y lo pasó a node-modules. Verifiqué a mano que no quedaran archivos `.pnp.*`, que el `.env` estuviera versionado y que la app no arrancara sin una variable obligatoria (`docker compose run --rm -e PORT= api yarn start`).

```text
Contexto: prueba técnica "Catálogo de Productos UPC". Proyecto NestJS en api/, corriendo en Docker (servicio `api` del docker-compose.yml; la BD es el servicio `db`). Gestor: yarn 4 con node-modules. Las dependencias ya están instaladas.

OBJETIVO: dejar el servidor funcionando bien (configuración, conexión a PostgreSQL, CORS, validación y manejo de errores) y un endpoint de prueba. NO implementes entidades, migraciones, carga, auth ni productos: van en otras tareas.

REGLAS
- No me preguntes por estructura, nombres ni configuración. Decide con este prompt y anota las decisiones en ia/planes/01-servidor-base.md. Pregúntame SOLO si vas a borrar código que yo haya escrito.
- yarn, nunca npm ni pnpm. No instales nada nuevo sin necesidad.
- Funciones flecha: const bootstrap = async () => {...}. Clases solo donde Nest las exige.
- Si algo falla, corrígelo tú y vuelve a verificar.

1) Limpieza: borra app.controller.ts, app.controller.spec.ts y app.service.ts del scaffold.

2) Configuración (src/config/)
- ConfigModule.forRoot({ isGlobal: true }) con validación al arrancar: si falta PORT, DATABASE_URL, JWT_SECRET o JWT_EXPIRES_IN, la app no arranca y el error dice cuál falta.
- Una factory con las opciones del ORM desde ConfigService.

3) main.ts
- CORS abierto a cualquier origen: app.enableCors({ origin: '*' }).
- ValidationPipe global: whitelist: true, transform: true, forbidNonWhitelisted: false.
- Filtro global de excepciones.
- Puerto desde ConfigService. Log al arrancar: "API escuchando en http://localhost:<PORT>".
- SIN prefijo global: las rutas de la prueba son /products, /categories, /auth/login, etc.

4) Filtro global de excepciones (src/common/filters/all-exceptions.filter.ts)
- HttpException → { statusCode, message, path, timestamp } con su status.
- Cualquier otro error → 500 con { statusCode: 500, message: "Ocurrió un error inesperado", correlationId, path, timestamp }. El stack completo va al Logger con el correlationId, NUNCA en la respuesta.
- timestamp en ISO 8601 UTC sin milisegundos.

5) Endpoint de prueba (módulo propio: src/prueba/)
- @Controller('api') con @Get('prueba') → responde "Hello world" (string plano). El texto sale del servicio, no del controlador.

6) Verificación (obligatoria)
- yarn build sin errores.
- curl -i http://localhost:3000/api/prueba → 200 y "Hello world".
- curl -i -H "Origin: http://ejemplo.com" http://localhost:3000/api/prueba → Access-Control-Allow-Origin: *.
- curl -i http://localhost:3000/no-existe → 404 con el formato { statusCode, message, path, timestamp }.
- Si docker dice que el puerto 3000 está ocupado, NO quites el mapeo de puertos ni cambies el puerto: avísame qué proceso lo ocupa.

AL TERMINAR: resumen corto con lo que hiciste, lo que decidiste y la salida de los curl.
```
