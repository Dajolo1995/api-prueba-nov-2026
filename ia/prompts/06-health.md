# 07 · Health de la API y la base de datos (HU-E2)

- **Herramienta:** Claude → Claude Code.
- **Revisión:** acepté dos ajustes del agente. El filtro de errores ahora conserva el detalle del 503 (qué componente está caído), y el error crudo de Prisma no sale en la respuesta del endpoint público: solo su código, y el texto completo va al log. Verifiqué que con la BD detenida responde 503 y que `docker compose ps` muestra la API `(healthy)`.

```text
GOAL (HU-E2): health endpoint reporting the API and database status, used as the healthcheck in docker-compose.

1) GET /health, @Public(), with @nestjs/terminus and PrismaHealthIndicator.pingCheck('database'). 200 when the DB answers, 503 when it doesn't.
2) docker-compose.yml, service api only:
    healthcheck:
      test: ["CMD-SHELL", "wget -qO- http://localhost:3000/health || exit 1"]
      interval: 10s
      timeout: 3s
      retries: 5
      start_period: 30s
3) Unit test: indicator up → ok; down → 503.

VERIFICATION
- docker compose ps shows api as (healthy).
- curl localhost:3000/health → 200 without a token.
- docker compose stop db → 503 → docker compose start db → 200.
```
