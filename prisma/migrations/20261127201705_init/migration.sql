-- CreateTable
CREATE TABLE "categories" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100),

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subcategories" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100),
    "category_id" INTEGER NOT NULL,

    CONSTRAINT "subcategories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "source_id" INTEGER,
    "upc_code" CHAR(12) NOT NULL,
    "upc_description" VARCHAR(255),
    "subcategory_id" INTEGER NOT NULL,
    "date_added" TIMESTAMPTZ,
    "updated_date" TIMESTAMPTZ,
    "added_by" VARCHAR(100),
    "modified_by" VARCHAR(100),
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "weight" INTEGER NOT NULL,
    "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" VARCHAR(150) NOT NULL,
    "password_hash" VARCHAR(100) NOT NULL,
    "role_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categories_code_key" ON "categories"("code");

-- CreateIndex
CREATE UNIQUE INDEX "subcategories_code_key" ON "subcategories"("code");

-- CreateIndex
CREATE INDEX "subcategories_category_id_idx" ON "subcategories"("category_id");

-- CreateIndex
CREATE INDEX "products_subcategory_id_idx" ON "products"("subcategory_id");

-- CreateIndex
CREATE INDEX "users_role_id_idx" ON "users"("role_id");

-- AddForeignKey
ALTER TABLE "subcategories" ADD CONSTRAINT "subcategories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_subcategory_id_fkey" FOREIGN KEY ("subcategory_id") REFERENCES "subcategories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written SQL: constraints Prisma's schema language cannot express.
-- - CHECKs on column values (UPC format, role weight).
-- - Partial unique indexes: uniqueness only among rows that are not
--   soft-deleted, so a deleted UPC / username / role code can be used again.
--   The username index is on LOWER(username) (case-insensitive).
-- - NOT NULL on roles.permissions: Prisma always creates list columns as
--   nullable; this keeps the column as strict as it was.
-- Prisma reports violations of the unique indexes as P2002, like any unique.
-- ---------------------------------------------------------------------------
ALTER TABLE products ADD CONSTRAINT products_upc_code_format CHECK (upc_code ~ '^[0-9]{12}$');
CREATE UNIQUE INDEX products_upc_code_active_key ON products (upc_code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX users_username_active_key ON users (LOWER(username)) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX roles_code_active_key ON roles (code) WHERE deleted_at IS NULL;
ALTER TABLE roles ADD CONSTRAINT roles_weight_min CHECK (weight >= 1);
ALTER TABLE roles ALTER COLUMN permissions SET NOT NULL;
