import { MOTION } from '../design/motion';

export type ToastTone = 'info' | 'success' | 'danger';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

let current: ToastItem | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let counter = 0;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

export function getToast(): ToastItem | null {
  return current;
}

export function subscribeToast(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissToast(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (!current) return;
  current = null;
  notify();
}

/** Show a short message. A new message replaces the old one. */
export function showToast(message: string, tone: ToastTone = 'info', ms: number = MOTION.toast): void {
  if (timer) clearTimeout(timer);
  counter += 1;
  current = { id: counter, message, tone };
  notify();
  timer = setTimeout(() => {
    timer = null;
    current = null;
    notify();
  }, Math.max(600, ms));
}
