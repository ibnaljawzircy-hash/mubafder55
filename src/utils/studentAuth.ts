import { Student } from '../types';

export function normalizeArabicDigits(val: string): string {
  return val.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function normalizeSaudiMobile(raw: string): string {
  return normalizeArabicDigits(raw)
    .replace(/\D/g, '')
    .replace(/^00966/, '')
    .replace(/^966/, '')
    .replace(/^0/, '');
}

/**
 * Returns the default initial password for a student account:
 * the last 5 digits of their normalized mobile number.
 */
export function getDefaultStudentPassword(mobile: string): string {
  const clean = normalizeSaudiMobile(mobile);
  return clean.slice(-5);
}

const PBKDF2_ITERATIONS = 100000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const len = hex.length / 2;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePbkdf2Hex(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

/**
 * Hashes a user password with a fresh random 16-byte salt using PBKDF2-SHA256.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  window.crypto.getRandomValues(salt);
  const hashHex = await derivePbkdf2Hex(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${hashHex}`;
}

async function verifyPbkdf2Hash(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations <= 0) return false;
  const salt = hexToBytes(parts[2]);
  const expectedHex = parts[3];
  const derivedHex = await derivePbkdf2Hex(password, salt, iterations);
  return constantTimeEqual(derivedHex, expectedHex);
}

/**
 * Verifies a student's entered password against:
 * 1. Stored salted PBKDF2 passwordHash (if set)
 * 2. Initial/legacy plaintext password in DB (if present)
 * 3. Default initial password (last 5 digits of mobile) when no custom password is set
 */
export async function verifyStudentPassword(
  student: Student,
  enteredPassword: string
): Promise<boolean> {
  const trimmed = enteredPassword.trim();
  if (!trimmed) return false;
  const normalizedDigits = normalizeArabicDigits(trimmed);

  // 1. Verify against hashed password if configured
  if (student.passwordHash) {
    if (await verifyPbkdf2Hash(trimmed, student.passwordHash)) return true;
    if (normalizedDigits !== trimmed && (await verifyPbkdf2Hash(normalizedDigits, student.passwordHash))) {
      return true;
    }
    return false;
  }

  // 2. Verify against an initial password explicitly stored in DB (if any)
  if (student.password && student.password.trim().length > 0) {
    const dbPass = student.password.trim();
    return (
      constantTimeEqual(trimmed, dbPass) ||
      constantTimeEqual(normalizedDigits, normalizeArabicDigits(dbPass))
    );
  }

  // 3. Default password for new/initial accounts: last 5 digits of student's mobile
  const defaultLast5 = getDefaultStudentPassword(student.mobile);
  if (!defaultLast5 || defaultLast5.length !== 5) return false;
  return constantTimeEqual(normalizedDigits, defaultLast5);
}

/**
 * Determines whether the user must complete the mandatory first-login password change:
 * - true if student.isFirstLogin is not explicitly false (default true for new/legacy accounts)
 * - OR true automatically if the entered password matches the last 5 digits of their mobile
 */
export function requiresFirstLoginPasswordChange(
  student: Student,
  enteredPassword: string
): boolean {
  const defaultLast5 = getDefaultStudentPassword(student.mobile);
  const normalizedEntered = normalizeArabicDigits(enteredPassword.trim());

  if (defaultLast5 && normalizedEntered === defaultLast5) {
    return true;
  }

  return student.isFirstLogin !== false;
}

/**
 * Validates the user's new password during mandatory first-login setup.
 * Returns an Arabic error string if invalid, or null if valid.
 */
export function validateNewPassword(
  newPassword: string,
  confirmPassword: string,
  mobile: string
): string | null {
  const trimmed = newPassword.trim();
  const confirmTrimmed = confirmPassword.trim();

  if (!trimmed || !confirmTrimmed) {
    return 'يرجى إدخال كلمة السر الجديدة وتأكيدها.';
  }

  if (trimmed.length < 6) {
    return 'يجب أن تتكون كلمة السر الجديدة من 6 أحرف أو أرقام على الأقل.';
  }

  if (trimmed.length > 100) {
    return 'كلمة السر طويلة جداً.';
  }

  if (trimmed !== confirmTrimmed) {
    return 'كلمة السر الجديدة وتأكيدها غير متطابقتين.';
  }

  const defaultLast5 = getDefaultStudentPassword(mobile);
  const normalizedNew = normalizeArabicDigits(trimmed);
  if (defaultLast5 && (trimmed === defaultLast5 || normalizedNew === defaultLast5)) {
    return 'لا يمكن استخدام آخر 5 أرقام من رقم الجوال ككلمة سر جديدة، يرجى اختيار كلمة سر مختلفة.';
  }

  return null;
}
