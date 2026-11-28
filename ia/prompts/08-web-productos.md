# 10 · Front: pantallas de productos

- **Herramienta:** Claude → Claude Code.
- **Revisión:** el agente cubrió los 55 puntos de verificación, incluidos errores simulados (400, 403 y 500 con su código para soporte). Aceptó una sola desviación: quitar el `maxLength` nativo del campo UPC porque cortaba lo pegado antes de limpiar los guiones.

Extracto del prompt:

```text
GOAL: listing, detail, create/edit form with dependent Category → SubCategory selects, delete with confirmation, and role-based actions. (HU-02, HU-04, HU-E3)

- Listing: paginated, filters and page in the URL, search with debounce, category filter, "Nuevo producto" / "Editar" / "Eliminar" only with their permissions. A manager sees ONLY "Ver".
- Detail: every field plus the audit section; 404 → "El producto no existe".
- Form: upcCode required, exactly 12 digits, TEXT (keeps leading zeros); category and subcategory required; description max 255.
  Dependent selects: subcategory disabled until a category is chosen; changing the category CLEARS the subcategory; in edit mode the initial load must NOT clear it.
  Duplicate UPC: on blur, a targeted API check ("Ese UpcCode ya existe"). Do NOT download the whole catalog (the PO asked for it; it doesn't scale and has a race condition): the real guarantee is the API's 409, shown on the field.
  The client does NOT send audit fields: the server sets them from the token.
- Delete: AlertDialog with description and UPC, toast, list refreshed.
- Errors: 403 → permissions toast; 500 → generic toast + correlationId for support.

VERIFICATION: 111 products, pagination, search, leading zero kept, required messages, dependent selects, duplicate warning, create/edit/delete as admin, manager without actions and redirected from /products/new.
```
