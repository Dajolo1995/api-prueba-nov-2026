/** Shared validation rules for users (create and update). */
export const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{4,128}$/s;
export const PASSWORD_MESSAGE =
  'La contraseña debe tener entre 4 y 128 caracteres, con al menos una letra y un número';
export const USERNAME_MESSAGE =
  'username debe ser un correo electrónico válido';
