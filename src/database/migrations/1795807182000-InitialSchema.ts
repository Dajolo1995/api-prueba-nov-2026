import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Initial schema, written by hand (synchronize is off everywhere).
 *
 * categories 1─N subcategories 1─N products
 * roles      1─N users
 *
 * products has no category_id: the category is reached through the
 * subcategory, so it can never be inconsistent.
 */
export class InitialSchema1795807182000 implements MigrationInterface {
  name = 'InitialSchema1795807182000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE categories (
        id   SERIAL       PRIMARY KEY,
        code VARCHAR(20)  NOT NULL,
        name VARCHAR(100) NULL,
        CONSTRAINT uq_categories_code UNIQUE (code)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE subcategories (
        id          SERIAL       PRIMARY KEY,
        code        VARCHAR(20)  NOT NULL,
        name        VARCHAR(100) NULL,
        category_id INT          NOT NULL,
        CONSTRAINT uq_subcategories_code UNIQUE (code),
        CONSTRAINT fk_subcategories_category FOREIGN KEY (category_id)
          REFERENCES categories (id) ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_subcategories_category_id ON subcategories (category_id)`,
    );

    // upc_code is CHAR(12) text, not numeric: UPCs can start with 0
    // (e.g. 010433218194) and a number would drop that digit.
    await queryRunner.query(`
      CREATE TABLE products (
        id              SERIAL       PRIMARY KEY,
        source_id       INT          NULL,
        upc_code        CHAR(12)     NOT NULL,
        upc_description VARCHAR(255) NULL,
        subcategory_id  INT          NOT NULL,
        date_added      TIMESTAMPTZ  NULL,
        updated_date    TIMESTAMPTZ  NULL,
        added_by        VARCHAR(100) NULL,
        modified_by     VARCHAR(100) NULL,
        CONSTRAINT uq_products_upc_code UNIQUE (upc_code),
        CONSTRAINT chk_products_upc_code CHECK (upc_code ~ '^[0-9]{12}$'),
        CONSTRAINT fk_products_subcategory FOREIGN KEY (subcategory_id)
          REFERENCES subcategories (id) ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_products_subcategory_id ON products (subcategory_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE roles (
        id          SERIAL       PRIMARY KEY,
        code        VARCHAR(30)  NOT NULL,
        name        VARCHAR(100) NOT NULL,
        weight      INT          NOT NULL,
        permissions TEXT[]       NOT NULL DEFAULT '{}',
        CONSTRAINT uq_roles_code UNIQUE (code),
        CONSTRAINT chk_roles_weight CHECK (weight >= 1)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE users (
        id            SERIAL       PRIMARY KEY,
        username      VARCHAR(150) NOT NULL,
        password_hash VARCHAR(100) NOT NULL,
        role_id       INT          NOT NULL,
        CONSTRAINT uq_users_username UNIQUE (username),
        CONSTRAINT fk_users_role FOREIGN KEY (role_id)
          REFERENCES roles (id) ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_users_role_id ON users (role_id)`,
    );
    // Login matches LOWER(username): this keeps that lookup indexed and stops
    // "Admin@x" and "admin@x" from coexisting.
    await queryRunner.query(
      `CREATE UNIQUE INDEX uq_users_username_lower ON users (LOWER(username))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Reverse dependency order; indexes and constraints go with their tables.
    await queryRunner.query(`DROP TABLE users`);
    await queryRunner.query(`DROP TABLE roles`);
    await queryRunner.query(`DROP TABLE products`);
    await queryRunner.query(`DROP TABLE subcategories`);
    await queryRunner.query(`DROP TABLE categories`);
  }
}
