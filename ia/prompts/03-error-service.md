# 03 · ErrorService por status

- **Herramienta:** Claude → Claude Code.
- **Origen:** la propuesta inicial era lanzar las excepciones de Nest directamente desde los servicios. **Decidí** centralizarlas en un servicio con un método por status, para que en cualquier servicio solo haya que llamar el error con su mensaje. El filtro global sigue armando el formato.
- **Revisión:** este prompt pedía comentarios en español. Al revisar el resultado **cambié la regla**: los comentarios del código van en inglés y los mensajes al usuario en español. Se corrigió en el módulo siguiente. El agente subió la imagen a Node 24 porque Jest no carga los paquetes ESM de Nest 12 en Node 22; lo acepté y lo documenté en el README.

```text
Contexto: prueba técnica "Catálogo de Productos UPC". API NestJS en api/ corriendo en Docker, yarn 4 con node-modules. Ya existe el servidor base: ConfigModule con validación, ORM conectado, CORS abierto, ValidationPipe global, AllExceptionsFilter y GET /api/prueba.

OBJETIVO: un ErrorService centralizado para lanzar errores HTTP por status, de modo que en cualquier servicio solo haya que llamar el método con el mensaje. El formato de la respuesta lo sigue armando AllExceptionsFilter.

1) src/common/errors/error.service.ts (@Injectable)
Cada método lanza la excepción de Nest correspondiente y declara retorno `never`:
- badRequest(message: string | string[]) → 400
- unauthorized(message = 'No autorizado') → 401
- forbidden(message = 'No tienes permisos para realizar esta acción') → 403
- notFound(message: string) → 404
- methodNotAllowed(message: string) → 405
- conflict(message: string) → 409
- handle(error: unknown): never → para usar en los catch:
    * si es HttpException → lo relanza tal cual;
    * si es una violación de unicidad de la BD → conflict('El registro ya existe');
    * cualquier otro → lo relanza sin tocar (el filtro lo convierte en 500 con correlationId).

2) src/common/common.module.ts: @Global() con providers y exports [ErrorService]. Impórtalo en AppModule.

3) AllExceptionsFilter conserva sus dos ramas: HttpException con su status y mensaje, y el resto como 500 genérico con correlationId.

4) Endpoint temporal GET /api/prueba/error/:status para probar cada status (se borra en el próximo módulo).

5) Test unitario del ErrorService: cada método lanza la excepción y el status correctos; handle() relanza HttpException, traduce la violación de unicidad a 409 y relanza los demás errores.

VERIFICACIÓN
- yarn build sin errores; tests en verde.
- curl a /api/prueba/error/{400,401,403,404,405,409,500}: cada uno con su statusCode y el formato { statusCode, message, path, timestamp }; el 500 con correlationId y mensaje genérico.
- En docker compose logs api aparece el stack del 500 con el mismo correlationId de la respuesta.

AL TERMINAR: resumen corto, la salida de los 7 curl y las decisiones que tomaste.
```
