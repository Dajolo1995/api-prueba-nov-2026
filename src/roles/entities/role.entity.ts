import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import type { Permission } from '../permissions';

@Entity({ name: 'roles' })
export class Role {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 30, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  /** Privilege rank: 1 is the most privileged. */
  @Column({ type: 'int' })
  weight: number;

  @Column({ type: 'text', array: true, default: () => `'{}'` })
  permissions: Permission[];

  @OneToMany(() => User, (user) => user.role)
  users: User[];
}
