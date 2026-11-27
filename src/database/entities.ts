import { Category } from '../catalog/entities/category.entity';
import { SubCategory } from '../catalog/entities/subcategory.entity';
import { Product } from '../products/entities/product.entity';
import { Role } from '../roles/entities/role.entity';
import { User } from '../users/entities/user.entity';

/** Explicit entity list for the TypeORM CLI (the app uses autoLoadEntities). */
export const ENTITIES = [Category, SubCategory, Product, Role, User];
