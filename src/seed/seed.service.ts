import { writeFile, readFile } from 'fs/promises';
import { resolve } from 'path';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hash } from 'bcryptjs';
import { parse } from 'csv-parse/sync';
import { DataSource, EntityManager, In } from 'typeorm';
import { Category } from '../catalog/entities/category.entity';
import { SubCategory } from '../catalog/entities/subcategory.entity';
import { ErrorService } from '../common/errors/error.service';
import { Product } from '../products/entities/product.entity';
import { Role } from '../roles/entities/role.entity';
import { User } from '../users/entities/user.entity';
import { analyzeRows, CsvAnalysis, RowIssue } from './csv-analyzer';
import { BCRYPT_ROUNDS, ROLE_SEEDS, USER_SEEDS } from './seed-data';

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
 * Every insert uses ON CONFLICT DO NOTHING (roles by code, categories and
 * subcategories by code, products by upc_code, users by username), all in one
 * transaction: re-running never duplicates rows and never overwrites changes
 * made from the app.
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    private readonly errors: ErrorService,
  ) {}

  /**
   * Startup hook (runs after migrations). Loads the CSV only when
   * SEED_ON_STARTUP is "true" (default) and the products table is empty;
   * otherwise it only makes sure the roles and users exist.
   */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const enabled =
        this.config
          .get<string>('SEED_ON_STARTUP', 'true')
          .trim()
          .toLowerCase() === 'true';
      const products = await this.dataSource.getRepository(Product).count();

      if (enabled && products === 0) {
        this.logger.log('Startup load: products table is empty, loading CSV');
        await this.run();
        return;
      }

      const reason = enabled
        ? `data already loaded (${products} products)`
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

      const inserted = await this.dataSource.transaction(async (manager) => {
        const roles = await this.insertRoles(manager);
        const users = await this.insertUsers(manager);
        const categories = await this.insertCategories(manager, analysis);
        const subcategories = await this.insertSubCategories(manager, analysis);
        const products = await this.insertProducts(manager, analysis);
        return { categories, subcategories, products, roles, users };
      });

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
      return await this.dataSource.transaction(async (manager) => ({
        roles: await this.insertRoles(manager),
        users: await this.insertUsers(manager),
      }));
    } catch (error) {
      this.errors.handle(error);
    }
  }

  async countTotals(): Promise<TableCounts> {
    try {
      const count = (entity: new () => object) =>
        this.dataSource.getRepository(entity).count();
      const [categories, subcategories, products, roles, users] =
        await Promise.all([
          count(Category),
          count(SubCategory),
          count(Product),
          count(Role),
          count(User),
        ]);
      return { categories, subcategories, products, roles, users };
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** INSERT ... ON CONFLICT DO NOTHING RETURNING id; Postgres only returns the inserted rows. */
  private async insertIgnoringConflicts<T extends object>(
    manager: EntityManager,
    entity: new () => T,
    values: Partial<T>[],
  ): Promise<number> {
    try {
      if (values.length === 0) return 0;
      const result = await manager
        .createQueryBuilder()
        .insert()
        .into(entity)
        .values(values as never)
        .orIgnore()
        .returning('id')
        .execute();
      return (result.raw as unknown[]).length;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private async insertRoles(manager: EntityManager): Promise<number> {
    try {
      return await this.insertIgnoringConflicts(manager, Role, ROLE_SEEDS);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private async insertUsers(manager: EntityManager): Promise<number> {
    try {
      const roles = await manager.find(Role, {
        where: { code: In(USER_SEEDS.map((user) => user.roleCode)) },
      });
      const roleIds = new Map(roles.map((role) => [role.code, role.id]));
      const users = await Promise.all(
        USER_SEEDS.map(async (user) => ({
          username: user.username,
          passwordHash: await hash(user.password, BCRYPT_ROUNDS),
          roleId: roleIds.get(user.roleCode)!,
        })),
      );
      return await this.insertIgnoringConflicts(manager, User, users);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private async insertCategories(
    manager: EntityManager,
    analysis: CsvAnalysis,
  ): Promise<number> {
    try {
      const values = Object.keys(analysis.categories).map((code) => ({ code }));
      return await this.insertIgnoringConflicts(manager, Category, values);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private async insertSubCategories(
    manager: EntityManager,
    analysis: CsvAnalysis,
  ): Promise<number> {
    try {
      const categoryIds = await this.idsByCode(
        manager,
        Category,
        Object.keys(analysis.categories),
      );
      const values = Object.entries(analysis.categories).flatMap(
        ([categoryCode, subCodes]) =>
          subCodes.map((code) => ({
            code,
            categoryId: categoryIds.get(categoryCode)!,
          })),
      );
      return await this.insertIgnoringConflicts(manager, SubCategory, values);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private async insertProducts(
    manager: EntityManager,
    analysis: CsvAnalysis,
  ): Promise<number> {
    try {
      // Subcategory ids come from the DB, so an existing subcategory keeps the
      // category it has there even if it was changed from the app.
      const subCategoryIds = await this.idsByCode(
        manager,
        SubCategory,
        Object.values(analysis.categories).flat(),
      );
      const values = analysis.valid.map((row) => ({
        sourceId: row.sourceId,
        upcCode: row.upcCode,
        upcDescription: row.upcDescription,
        subCategoryId: subCategoryIds.get(row.subCategoryCode)!,
        dateAdded: row.dateAdded,
        updatedDate: row.updatedDate,
        addedBy: row.addedBy,
        modifiedBy: row.modifiedBy,
      }));
      return await this.insertIgnoringConflicts(manager, Product, values);
    } catch (error) {
      this.errors.handle(error);
    }
  }

  private async idsByCode(
    manager: EntityManager,
    entity: typeof Category | typeof SubCategory,
    codes: string[],
  ): Promise<Map<string, number>> {
    try {
      const rows: { id: number; code: string }[] = await manager.find(entity, {
        select: { id: true, code: true },
        where: { code: In(codes) },
      });
      return new Map(rows.map((row) => [row.code, row.id]));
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
