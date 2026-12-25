export const STRONG_PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;

export const STRONG_PASSWORD_MESSAGE =
  'Password must be at least 8 characters and include a letter, a number, and a special character.';

export const getPasswordChecks = (password = '') => [
  { label: 'At least 8 characters', passed: password.length >= 8 },
  { label: 'At least one letter (A–Z / a–z)', passed: /[A-Za-z]/.test(password) },
  { label: 'At least one number (0–9)', passed: /\d/.test(password) },
  { label: 'At least one special character (!@#$...)', passed: /[^A-Za-z0-9\s]/.test(password) },
];

export const isStrongPassword = (password = '') => STRONG_PASSWORD_REGEX.test(password);
