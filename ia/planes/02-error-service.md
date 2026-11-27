# 02 · ErrorService centralizado

Objetivo: lanzar errores HTTP desde cualquier servicio llamando a un método con el mensaje. El formato de la respuesta lo sigue armando `AllExceptionsFilter`.

## Decisiones

| # | Decisión | Por qué |
|---|----------|---------|
| 1 | Los métodos de `ErrorService` son propiedades flecha `readonly` que devuelven `never`. | Convención de funciones flecha del proyecto; `never` deja que TypeScript sepa que tras la llamada no sigue nada (`return this.errors.x()` en un `switch` compila sin `break`). |
| 2 | `PG_UNIQUE_VIOLATION = '23505'` se exporta desde `error.service.ts`. | Lo reutilizan la prueba unitaria y el endpoint temporal, sin repetir el número mágico. |
| 3 | `handle()` revisa `driverError.code` con un guard (`isUniqueViolation`), no con `as any`. | `driverError` está tipado como `Error`; el guard evita castear a ciegas. |
| 4 | Un `QueryFailedError` con otro código (p. ej. 23503 FK) se relanza sin tocar → 500. | Solo se pidió traducir el 23505; otros códigos se tratarán cuando haya un caso real. Está cubierto en la prueba. |
| 5 | `CommonModule` es `@Global()` y se importa una sola vez en `AppModule`. | Así cualquier servicio inyecta `ErrorService` sin importar el módulo. |
| 6 | No había `throw new XxxException(...)` en servicios existentes: no hubo nada que migrar. La validación de env sigue con `Error` normal. | Corre antes de que exista el contenedor de Nest. |
| 7 | **Imagen Docker: `node:22-alpine` → `node:24-alpine`.** | `@nestjs/common` 12 es solo ESM y Jest solo soporta `require(esm)` en Node ≥ 24.9. Con Node 22, `yarn test` fallaba en Docker («Must use import to load ES Module»). Node 24 es el LTS vigente y coincide con el del host. Alternativa descartada: transformar `node_modules` con Babel en Jest (más configuración y más lento). |
| 8 | La prueba e2e carga `CommonModule` junto con `PruebaModule`. | `PruebaService` ahora inyecta `ErrorService`. |
| 9 | Comentarios en español en el código y en Dockerfile / compose / .dockerignore, sin cambiar lógica. | Regla del proyecto. |
| 10 | Endpoint temporal: `GET /api/prueba/error/:status` con `ParseIntPipe`; un status no soportado responde 400 con la lista de válidos. | Para probar cada rama del ErrorService y del filtro. |

## ⚠️ Pendiente

- **Borrar en el próximo módulo** el endpoint temporal `GET /api/prueba/error/:status` (`PruebaController.getError` y `PruebaService.simulateError`).

## Verificación (2026-11-27)

- `yarn build` ✔ · `yarn lint` ✔ · `yarn test:e2e` ✔
- `docker compose exec api yarn test` → `error.service.spec.ts` 13/13 ✔
- `curl /api/prueba/error/{400,401,403,404,405,409,500}` → status y formato correctos; 409 «El registro ya existe»; 500 con `correlationId` ✔
- El stack del 500 aparece en `docker compose logs api` con el mismo `correlationId` ✔
