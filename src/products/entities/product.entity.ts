import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { SubCategory } from '../../catalog/entities/subcategory.entity';

/**
 * A product belongs to exactly one subcategory. There is deliberately no
 * category_id column: the category is reached through the subcategory, so the
 * two can never disagree.
 */
@Entity({ name: 'products' })
@Check('chk_products_upc_code', `upc_code ~ '^[0-9]{12}$'`)
export class Product {
  @PrimaryGeneratedColumn()
  id: number;

  /** Row Id from the CSV. Not unique in the file; kept for traceability only. */
  @Column({ name: 'source_id', type: 'int', nullable: true })
  sourceId: number | null;

  /**
   * CHAR(12) text, not a number: UPCs can start with 0 (e.g. 010433218194)
   * and a numeric column would silently drop that digit. This is a deliberate
   * deviation from the PO's request for a numeric field. The CHECK constraint
   * guarantees exactly 12 digits.
   */
  @Column({ name: 'upc_code', type: 'char', length: 12, unique: true })
  upcCode: string;

  @Column({
    name: 'upc_description',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  upcDescription: string | null;

  @Index('idx_products_subcategory_id')
  @Column({ name: 'subcategory_id', type: 'int' })
  subCategoryId: number;

  @ManyToOne(() => SubCategory, (subCategory) => subCategory.products, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'subcategory_id' })
  subCategory: SubCategory;

  /** Nullable: invalid dates in the CSV are stored as null (with a warning in the load report). */
  @Column({ name: 'date_added', type: 'timestamptz', nullable: true })
  dateAdded: Date | null;

  /** Nullable: invalid dates in the CSV are stored as null (with a warning in the load report). */
  @Column({ name: 'updated_date', type: 'timestamptz', nullable: true })
  updatedDate: Date | null;

  @Column({ name: 'added_by', type: 'varchar', length: 100, nullable: true })
  addedBy: string | null;

  @Column({ name: 'modified_by', type: 'varchar', length: 100, nullable: true })
  modifiedBy: string | null;
}
