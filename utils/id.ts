/**
 * Pulse OS — Utility Functions
 */

export function uid(prefix = ''): string {
  return `${prefix}${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function shortId(): string {
  return Math.random().toString(36).slice(2, 8);
}

export function generateId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}