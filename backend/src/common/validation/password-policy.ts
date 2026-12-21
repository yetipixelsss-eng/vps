export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).+$/;

export const isValidPassword = (password: string): boolean =>
  password.length >= PASSWORD_MIN_LENGTH && PASSWORD_PATTERN.test(password);
