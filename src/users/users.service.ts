import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ErrorService } from '../common/errors/error.service';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly errors: ErrorService,
  ) {}

  /** All users ordered by id, with their role. The password hash is never included. */
  async findAll(): Promise<User[]> {
    try {
      return await this.users.find({
        relations: { role: true },
        order: { id: 'ASC' },
      });
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /** User with its role, or 404 when it does not exist. */
  async findById(id: number): Promise<User> {
    try {
      const user = await this.users.findOne({
        where: { id },
        relations: { role: true },
      });
      if (!user) this.errors.notFound(`El usuario con id ${id} no existe`);
      return user;
    } catch (error) {
      this.errors.handle(error);
    }
  }

  /**
   * For login only: the one query that loads passwordHash (excluded by default).
   * Matches the username case-insensitively after trimming it.
   */
  async findByUsernameWithPassword(username: string): Promise<User | null> {
    try {
      return await this.users
        .createQueryBuilder('user')
        .addSelect('user.passwordHash')
        .leftJoinAndSelect('user.role', 'role')
        .where('LOWER(user.username) = LOWER(:username)', {
          username: username.trim(),
        })
        .getOne();
    } catch (error) {
      this.errors.handle(error);
    }
  }
}
