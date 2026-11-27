import { registerDecorator, ValidationOptions } from 'class-validator';
import { ALL_PERMISSIONS, isPermission } from '../permissions';

const invalidOf = (value: unknown): unknown[] =>
  Array.isArray(value) ? value.filter((item) => !isPermission(item)) : [];

/**
 * Every item must be one of ALL_PERMISSIONS. The message lists exactly which
 * items are invalid, so the client knows what to fix.
 */
export const IsKnownPermissions =
  (options?: ValidationOptions): PropertyDecorator =>
  (target: object, propertyName: string | symbol): void => {
    registerDecorator({
      name: 'isKnownPermissions',
      target: target.constructor,
      propertyName: propertyName.toString(),
      options,
      validator: {
        validate: (value: unknown) =>
          Array.isArray(value) && invalidOf(value).length === 0,
        defaultMessage: (args) =>
          `Permisos inválidos: ${invalidOf(args?.value)
            .map((item) => JSON.stringify(item))
            .join(', ')}. Permitidos: ${ALL_PERMISSIONS.join(', ')}`,
      },
    });
  };
