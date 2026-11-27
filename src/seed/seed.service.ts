import { writeFile, readFile } from 'fs/promises';
import { resolve } from 'path';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import { hash } from 'bcryptjs';
import { parse } from 'csv-parse/sync';
import { ErrorService } from '../common/errors/error.service';
import { PrismaService } from '../prisma/prisma.service';
import { BCRYPT_ROUNDS } from '../users/password';
import { analyzeRows, CsvAnalysis, RowIssue } from './csv-analyzer';
import { ROLE_SEEDS, USER_SEEDS } from './seed-data';

/** Interactive transactions default to 5 s; hashing and 111 inserts can take longer on a cold start. */
const TRANSACTION_TIMEOUT_MS = 30_000;

/** Per-table row counts. */
export interface TableCounts {
  categories: number;
  subcategories: number;
  products: number;
  roles: number;
  users: number;
}

export interface LoadResult {
  totalRows: number;
  valid: number;
  rejected: number;
  duplicates: number;
  conflicts: number;
  warnings: number;
  accounted: number;
  inserted: TableCounts;
  totals: TableCounts;
}

const REPORT_FILE = 'load-report.json';

const formatCounts = (counts: TableCounts): string =>
  `${counts.categories} categories, ${counts.subcategories} subcategories, ` +
  `${counts.products} products, ${counts.roles} roles, ${counts.users} users`;

const toLoadResult = (
  analysis: CsvAnalysis,
  inserted: TableCounts,
  totals: TableCounts,
): LoadResult => ({
  totalRows: analysis.totalRows,
  valid: analysis.valid.length,
  rejected: analysis.rejected.length,
  duplicates: analysis.duplicates.length,
  conflicts: analysis.conflicts.length,
  warnings: analysis.warnings.length,
  accounted:
    analysis.valid.length +
    analysis.rejected.length +
    analysis.duplicates.length +
    analysis.conflicts.length,
  inserted,
  totals,
});

/** Prints an issue list as a table (console.table renders it best in the logs). */
const printTable = (title: string, issues: RowIssue[]): void => {
  console.log(`\n${title} (${issues.length})`);
  if (issues.length > 0) console.table(issues);
};

/**
 * Loads the products CSV plus the base roles and users.
 *
 * Everything runs in one transaction and only inserts what is missing, so
 * re-running never duplicates rows and never overwrites changes made from the
 * app:
 * - categories and subcategories (no soft delete, plain unique code):
 *   createMany with skipDuplicates.
 * - roles (code), users (username) and products (UPC): the existing values in
 *   ANY state, soft-deleted included, are read first and filtered out. See
 *   insertRoles for why skipDuplicates is not enough there.
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly errors: ErrorService,
  ) {}

  /**
   * Startup hook. Migrations already ran (`prisma migrate deploy` before the
   * app starts). Loads the CSV only when SEED_ON_STARTUP is "true" (default)
   * and the products table is empty; otherwise it only makes sure the roles
   * and users exist.
   */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const enabled =
        this.config
          .get<string>('SEED_ON_STARTUP', 'true')
          .trim()
          .toLowerCase() === 'true';
      // No deletedAt filter on purpose: if every product was soft-deleted the
      // data is still "loaded"; the load must not start over.
      const products = await this.prisma.product.count();

      if (enabled && products === 0) {
        this.logger.log('Startup load: products table is empty, loading CSV');
        await this.run();
        return;
      }

      const reason = enabled
        ? `data already loaded (${products} products, soft-deleted included)`
        : 'SEED_ON_STARTUP is not "true"';
      this.logger.log(
        `Startup load skipped: ${reason}; only ensuring roles and users`,
      );
      const inserted = await this.ensureRolesAndUsers();
      const totals = await this.countTotals();
      this.logger.log(
        `Roles/users inserted this run: ${inserted.roles} roles, ${inserted.users} users | Totals: ${formatCounts(totals)}`,
      );
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Full load: analyzes the CSV, inserts everything idempotently, logs and writes the report. */
  async run(): Promise<LoadResult> {
    try {
      const csvPath = this.config.getOrThrow<string>('CSV_PATH');
      const records = parse(await readFile(csvPath), {
        bom: true,
        skip_empty_lines: true,
        relax_column_count: true,
      }) as string[][];
      const analysis = analyzeRows(records);

      const inserted = await this.prisma.$transaction(
        async (tx) => {
          const roles = await this.insertRoles(tx);
          const users = await this.insertUsers(tx);
          const categories = await this.insertCategories(tx, analysis);
          const subcategories = await this.insertSubCategories(tx, analysis);
          const products = await this.insertProducts(tx, analysis);
          return { categories, subcategories, products, roles, users };
        },
        { timeout: TRANSACTION_TIMEOUT_MS },
      );

      const totals = await this.countTotals();
      const result = toLoadResult(analysis, inserted, totals);
      this.logSummary(result, analysis);
      await this.writeReport(csvPath, result, analysis);
      return result;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Inserts the base roles and users if missing. Returns how many were inserted. */
  async ensureRolesAndUsers(): Promise<Pick<TableCounts, 'roles' | 'users'>> {
    try {
      return await this.prisma.$transaction(
        async (tx) => ({
          roles: await this.insertRoles(tx),
          users: await this.insertUsers(tx),
        }),
        { timeout: TRANSACTION_TIMEOUT_MS },
      );
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Row counts; products, roles and users count active rows only. */
  async countTotals(): Promise<TableCounts> {
    try {
      const [categories, subcategories, products, roles, users] =
        await this.prisma.$transaction([
          this.prisma.category.count(),
          this.prisma.subCategory.count(),
          this.prisma.product.count({ where: { deletedAt: null } }),
          this.prisma.role.count({ where: { deletedAt: null } }),
          this.prisma.user.count({ where: { deletedAt: null } }),
        ]);
      return { categories, subcategories, products, roles, users };
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /**
   * Roles, users and products are unique only among active rows (partial
   * unique indexes WHERE deleted_at IS NULL). skipDuplicates (ON CONFLICT DO
   * NOTHING) only skips rows that clash with an ACTIVE one, so it would
   * re-insert a role, user or product that was soft-deleted from the app. The
   * existing values are therefore read in any state and filtered out first.
   */
  private async insertRoles(tx: Prisma.TransactionClient): Promise<number> {
    try {
      const existing = await tx.role.findMany({ select: { code: true } });
      const codes = new Set(existing.map((role) => role.code));
      const missing = ROLE_SEEDS.filter((role) => !codes.has(role.code));
      if (missing.length === 0) return 0;
      const { count } = await tx.role.createMany({ data: missing });
      return count;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Same approach as insertRoles; usernames compared lower-case. */
  private async insertUsers(tx: Prisma.TransactionClient): Promise<number> {
    try {
      const existing = await tx.user.findMany({ select: { username: true } });
      const usernames = new Set(
        existing.map((user) => user.username.toLowerCase()),
      );
      const roles = await tx.role.findMany({
        where: {
          code: { in: USER_SEEDS.map((user) => user.roleCode) },
          deletedAt: null,
        },
        select: { id: true, code: true },
      });
      const roleIds = new Map(roles.map((role) => [role.code, role.id]));
      // A seed user whose role is no longer active is skipped instead of failing the load.
      const missing = USER_SEEDS.filter(
        (user) =>
          !usernames.has(user.username.toLowerCase()) &&
          roleIds.has(user.roleCode),
      );
      if (missing.length === 0) return 0;
      const data = await Promise.all(
        missing.map(async (user) => ({
          username: user.username.trim().toLowerCase(),
          passwordHash: await hash(user.password, BCRYPT_ROUNDS),
          roleId: roleIds.get(user.roleCode)!,
        })),
      );
      const { count } = await tx.user.createMany({ data });
      return count;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private async insertCategories(
    tx: Prisma.TransactionClient,
    analysis: CsvAnalysis,
  ): Promise<number> {
    try {
      const { count } = await tx.category.createMany({
        data: Object.keys(analysis.categories).map((code) => ({ code })),
        skipDuplicates: true,
      });
      return count;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private async insertSubCategories(
    tx: Prisma.TransactionClient,
    analysis: CsvAnalysis,
  ): Promise<number> {
    try {
      const categories = await tx.category.findMany({
        where: { code: { in: Object.keys(analysis.categories) } },
        select: { id: true, code: true },
      });
      const categoryIds = new Map(categories.map((c) => [c.code, c.id]));
      const { count } = await tx.subCategory.createMany({
        data: Object.entries(analysis.categories).flatMap(
          ([categoryCode, subCodes]) =>
            subCodes.map((code) => ({
              code,
              categoryId: categoryIds.get(categoryCode)!,
            })),
        ),
        skipDuplicates: true,
      });
      return count;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** Same approach as insertRoles: a soft-deleted product is never brought back. */
  private async insertProducts(
    tx: Prisma.TransactionClient,
    analysis: CsvAnalysis,
  ): Promise<number> {
    try {
      const existing = await tx.product.findMany({ select: { upcCode: true } });
      const upcs = new Set(existing.map((product) => product.upcCode));
      // Subcategory ids come from the DB, so an existing subcategory keeps the
      // category it has there even if it was changed from the app.
      const subCategories = await tx.subCategory.findMany({
        where: { code: { in: Object.values(analysis.categories).flat() } },
        select: { id: true, code: true },
      });
      const subCategoryIds = new Map(subCategories.map((s) => [s.code, s.id]));
      const data = analysis.valid
        .filter((row) => !upcs.has(row.upcCode))
        .map((row) => ({
          sourceId: row.sourceId,
          upcCode: row.upcCode,
          upcDescription: row.upcDescription,
          subCategoryId: subCategoryIds.get(row.subCategoryCode)!,
          dateAdded: row.dateAdded,
          updatedDate: row.updatedDate,
          addedBy: row.addedBy,
          modifiedBy: row.modifiedBy,
        }));
      if (data.length === 0) return 0;
      const { count } = await tx.product.createMany({ data });
      return count;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private logSummary(result: LoadResult, analysis: CsvAnalysis): void {
    try {
      this.logger.log(
        [
          'Load summary',
          `  Rows in file: ${result.totalRows} | Valid products: ${result.valid} (${result.warnings} warnings) | ` +
            `Rejected: ${result.rejected} | Exact duplicates: ${result.duplicates} | ` +
            `Conflicts: ${result.conflicts} | Accounted ${result.accounted}/${result.totalRows}`,
          `  Inserted this run: ${formatCounts(result.inserted)}`,
          `  Totals: ${formatCounts(result.totals)}`,
        ].join('\n'),
      );
      printTable('Rejected rows', analysis.rejected);
      printTable('Duplicates and conflicts', [
        ...analysis.duplicates,
        ...analysis.conflicts,
      ]);
      printTable('Warnings (rows loaded)', analysis.warnings);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private async writeReport(
    csvPath: string,
    result: LoadResult,
    analysis: CsvAnalysis,
  ): Promise<void> {
    try {
      const path = resolve(REPORT_FILE);
      const report = {
        generatedAt: new Date().toISOString(),
        csvPath,
        summary: result,
        categories: analysis.categories,
        rejected: analysis.rejected,
        duplicates: analysis.duplicates,
        conflicts: analysis.conflicts,
        warnings: analysis.warnings,
      };
      await writeFile(path, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
      this.logger.log(`Full load report written to ${path}`);
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
