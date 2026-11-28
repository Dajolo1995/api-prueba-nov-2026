# Uso de IA en la prueba técnica

## Herramientas

| Herramienta | Para qué la usé |
|---|---|
| **Claude (chat, claude.ai)** | Analizar el PDF y el CSV, planear el trabajo por módulos, redactar los prompts para el agente y revisar cada entrega antes de aprobarla. |
| **Claude Code (agente)** | Implementar cada módulo a partir de un prompt cerrado, correr las verificaciones (build, lint, tests, curl, navegador) y reportar lo que hizo y lo que decidió. |

No usé Copilot, ChatGPT ni Cursor.

## Cómo trabajé

1. **Análisis antes de escribir código.** Leí el PDF y el CSV con Claude y separé lo que pide el negocio de lo que, tal como está escrito, sería un problema técnico o de seguridad (ver [planes/00-analisis-inicial.md](planes/00-analisis-inicial.md)).
2. **Un módulo a la vez.** Dividí el trabajo en módulos (servidor base → errores → modelo y carga → auth y CRUD → health → front) y para cada uno armé un prompt con contexto, reglas, objetivo y una verificación obligatoria con resultados esperados (por ejemplo, la carga del CSV tenía que dar exactamente 111 / 7 / 1 / 1 / 6).
3. **Revisión y aprobación por módulo.** Ningún módulo pasaba al siguiente sin que yo revisara el reporte del agente, verificara a mano en la terminal y aprobara. Cuando algo no estaba como lo quería, se corregía antes de seguir.
4. **Commits a mi cargo.** Desde la mitad del trabajo le prohibí al agente hacer commits y crear archivos `.md`: yo agrupé los cambios y escribí los mensajes, para que el historial quedara por módulo y con Conventional Commits.
5. **Reglas fijas en todos los prompts:** yarn (nunca npm/pnpm), comentarios de código en inglés y mensajes al usuario en español, componentes React como `const Componente = () => {}` con `export default` al final, `try/catch` con `ErrorService` en los servicios, listados paginados, "no preguntes, decide y documenta; pregunta solo si vas a borrar algo mío".

Los prompts que usé con el agente están en [prompts/](prompts/), en el orden en que los corrí. Los más largos están como extracto: conservan las reglas, el objetivo y la verificación. Los planes que el agente fue escribiendo durante el trabajo están en [planes/](planes/).

## Qué acepté, qué modifiqué y qué descarté

### Decisiones mías (cambié o definí el rumbo)

| Decisión | Por qué |
|---|---|
| **Cambiar TypeORM por Prisma 6** cuando el back ya funcionaba con TypeORM. | En la defensa tengo que hacer un cambio en vivo. Prefiero un ORM que domino y puedo explicar línea por línea. Pedí que el comportamiento de la API quedara idéntico, y se comparó antes/después con los mismos curl. |
| **`ErrorService` con un método por status** (`badRequest`, `notFound`, `conflict`…) en vez de lanzar excepciones sueltas. | Los servicios solo llaman el error con el mensaje; el formato lo arma un único filtro global. Es el patrón que uso en mis proyectos. |
| **Dos servicios por módulo (query y command) en un solo controller.** | Separar lecturas de escrituras deja cada servicio pequeño y fácil de probar. |
| **Borrado lógico** en productos, usuarios y roles. | Ningún DELETE elimina datos. Esto obligó a cambiar la unicidad del UPC a "única entre activos" (índice parcial) y a que la carga no reviva productos borrados. |
| **Paginación obligatoria** en todos los listados. | Requisito propio: ningún listado devuelve la tabla completa. |
| **Roles con peso y permisos**, como los manejo en otro proyecto, y CRUD de usuarios y roles en la API. | El guard valida permisos, no nombres de rol, y consulta el usuario en la BD en cada petición: quitar un permiso o borrar un usuario aplica de inmediato. |
| **Cargar con advertencia** las filas del CSV con fechas inválidas, en vez de rechazarlas (la propuesta inicial era rechazarlas). | El producto es válido aunque la fecha de auditoría venga mal; se carga con la fecha vacía y queda en el reporte. |
| **Token de 24 h** guardado en localStorage. | Compromiso entre "no expira" (lo que pidió el PO) y la seguridad. |
| **CORS abierto** a cualquier origen. | La API autentica con `Authorization: Bearer`, no con cookies, así que abrir CORS no habilita CSRF. |
| **yarn 4 con node-modules**, back en Docker y Postgres en el puerto 5151; **front local sin Docker**. | Preferencias de entorno. Sin Plug'n'Play, que dio problemas al inicio. |
| **Comentarios del código en inglés**, mensajes al usuario en español. | Corregí al agente cuando dejó comentarios en español y lo fijé como regla. |
| **Revisión módulo por módulo** y commits hechos por mí. | Control del historial y de la calidad. |

### Lo que acepté de la IA

Del análisis inicial acepté las desviaciones de seguridad frente a lo que pedía el PO (detalle en [planes/00-analisis-inicial.md](planes/00-analisis-inicial.md)):

- Login por `POST` con el body, no `GET` con credenciales en la URL (`GET /auth/login` responde 405 explicando la ruta correcta).
- El JWT se firma solo con el secreto de la API; el header `X-Jwt-Secret` se ignora y no existe `NEXT_PUBLIC_JWT_SECRET`.
- Contraseñas con bcrypt (soporte resetea, no lee contraseñas).
- Un solo mensaje 401 para usuario inexistente o contraseña incorrecta.
- Errores 500 con mensaje genérico y `correlationId`; el detalle técnico solo va al log.
- `DELETE /products/:id` en lugar de `GET /products/:id/delete` (que responde 405).
- Campos de auditoría puestos por el servidor con el usuario del token, no por el cliente.
- UPC como `CHAR(12)` de texto y no numérico: hay UPC que empiezan en 0.
- Validación de UPC duplicado con el 409 de la API y un aviso previo puntual, en lugar de descargar todo el catálogo en el front.
- Reglas de la carga del CSV: rechazo, normalización, advertencias, duplicados exactos y conflictos, con un reporte donde las 120 filas quedan contabilizadas.

### Lo que modifiqué de lo que generó la IA

- El agente tradujo un comentario **del `docker-compose.yml` entregado por la empresa**; lo revertí al original, porque ese archivo no se toca.
- Un prompt pedía comentarios en español; lo cambié a inglés para todo el proyecto.
- Unifiqué tres módulos planeados por separado (modelo, migración y carga) en un solo prompt para ganar tiempo.
- La primera versión del front iba en Docker; la dejé local.
- La propuesta de usar la contraseña del PDF para el admin la mantuve (yo había pensado en otra más simple), porque el evaluador entra con esas credenciales.

### Lo que descarté

- **GraphQL además de REST**: el PDF pide REST explícitamente.
- **TypeORM** (ver arriba).
- **Prisma 7/8**: me quedé en la 6, la versión que manejo, sin adapters ni `prisma.config.ts`.
- **`@nestjs/observe`** al crear el proyecto: servicio externo que la prueba no pide.
- **Descargar el catálogo completo en el front** para detectar UPC duplicados: no escala y tiene condición de carrera.
- **Front en Docker**.

## Cómo verifiqué lo que generó la IA

- Cada prompt traía su verificación con resultados esperados; el agente no podía reportar terminado sin pasarla.
- Yo repetí las verificaciones clave a mano: `git ls-files`, `git log`, consultas en psql (roles, permisos, UPC con cero inicial), `docker compose ps`, tests dentro del contenedor y pruebas en el navegador con admin y gerente.
- Al pasar a Prisma, el agente comparó las respuestas de la API antes y después con el mismo script de curl. Así salió un bug real (`contains` de Prisma no escapa `%` ni `_`), que se corrigió.
