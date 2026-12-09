import { User } from '../types';

export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

export function matchesUser(user: User, rawQuery: string): boolean {
  const q = normalizeSearch(rawQuery);
  if (!q) return true;
  const hay = normalizeSearch(
    `${user.name} ${user.email} ${user.code} ${user.role} ${user.department} ${user.phone}`
  );
  return hay.includes(q);
}
