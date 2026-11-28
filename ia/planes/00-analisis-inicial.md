# Análisis inicial del PDF y del CSV

Antes de escribir código revisé el enunciado con Claude. Las historias las redactó un Product Owner no técnico, y varias piden cosas que, implementadas tal cual, son malas prácticas de seguridad o de datos. Para cada una dejé la decisión y el porqué.

## Requisitos del PO que cambié

| Lo que pide el PO | El problema | Qué hice |
|---|---|---|
| El Front manda `JWT_SECRET` en `X-Jwt-Secret` y la API firma con ese secreto | El secreto queda en el bundle del navegador (`NEXT_PUBLIC_`) y cualquiera puede fabricar un token de admin | El secreto vive solo en el `.env` de la API; el header se ignora |
| `GET /auth/login?username=&password=` | Credenciales en logs del servidor, proxies e historial del navegador | `POST /auth/login` con body; el GET responde 405 explicando la ruta |
| El token no expira | Un token robado sirve para siempre | Expira a las 24 h |
| La contraseña debe poder leerse desde la BD | Texto plano | bcrypt; soporte resetea la contraseña |
| El 401 dice si el usuario no existe o si la contraseña está mal | Enumeración de usuarios | Mismo mensaje en los dos casos |
| UpcCode como campo numérico | Pierde los ceros a la izquierda (`010433218194`) | `CHAR(12)` con `CHECK` de 12 dígitos |
| Cargar todas las filas "tal como vienen" | Choca con UPC único y con "la subcategoría pertenece a la categoría" | Se cargan las válidas, y las demás quedan contabilizadas en un reporte (rechazadas, duplicadas, en conflicto o con advertencia) |
| El Front descarga todo el catálogo para revisar si el UPC existe | No escala y tiene condición de carrera | 409 de la API como garantía + aviso previo con una consulta puntual |
| El Front envía DateAdded, AddedBy, UpdatedDate y ModifiedBy | Cualquiera falsea la auditoría | Los pone el servidor con el usuario del token |
| Errores con el "mensaje técnico completo" | Expone stack, SQL y estructura interna | Mensaje genérico + `correlationId`; el detalle va al log |
| Borrar con `GET /products/:id/delete` | Un GET no debe modificar datos (prefetch, crawlers) | `DELETE /products/:id`; el GET responde 405 |
| Token en el body en las mutaciones | Inconsistente y no estándar | `Authorization: Bearer` en todas las peticiones |
| `POST /load` sin token | Cualquiera puede relanzar la carga | Carga automática al arrancar + comando `yarn seed` |

## Lo que trae el CSV (120 filas)

| Id | Problema | Resultado |
|---|---|---|
| 2 (repetido) | Fila duplicada exacta | Omitida, reportada como duplicado |
| 9 y 101 | Mismo UPC con productos distintos | Conflicto: gana el `UpdatedDate` más reciente (101) |
| 50 (repetido) | Mismo Id, productos distintos | Ambos válidos: el Id del archivo no sirve como llave (`source_id` sin unicidad) |
| 102 | UPC que empieza en 0 | Válido; prueba que el UPC no puede ser numérico |
| 103 | 11 dígitos (cero comido por Excel) | Rechazado |
| 104 | `4.24E+11` (notación científica) | Rechazado |
| 105 | Letra O en vez de cero | Rechazado (no se autocorrige) |
| 107 | Espacios alrededor del UPC | Válido con trim (advertencia) |
| 108 | Códigos en minúscula | Normalizados a mayúscula (advertencia) |
| 109, 110 | Comas y comillas escapadas | Válidos con un parser CSV real |
| 111 | Sin descripción | Válido (la descripción no es obligatoria) |
| 112 | Subcategoría de otra categoría | Rechazado |
| 113, 114 | Sin categoría / sin subcategoría | Rechazados |
| 115 | `2026-02-30` (fecha inexistente) | Cargado con la fecha vacía (advertencia) |
| 116 | `15/03/2026 10:00` (no es ISO) | Cargado con la fecha vacía (advertencia) |
| 117 | UpdatedDate anterior a DateAdded | Cargado tal cual (advertencia) |
| 118 | Coma sin comillas (10 columnas) | Rechazado como fila mal formada |

**Resultado esperado de la carga:** 5 categorías, 17 subcategorías, 111 productos, 7 rechazadas, 1 duplicado, 1 conflicto y 6 advertencias. 120/120 filas contabilizadas.

En la primera propuesta las filas 115–117 se rechazaban. Decidí cargarlas con advertencia: el producto es válido aunque la fecha de auditoría venga mal.
