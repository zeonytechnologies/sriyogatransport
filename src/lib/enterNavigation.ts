import type React from 'react';

/**
 * Moves keyboard focus to the next focusable form control when Enter is pressed.
 * Allows Shift+Enter or Enter inside a <textarea> (when Ctrl/Shift is held) or on buttons.
 */
export function handleEnterToNextField(
  e: React.KeyboardEvent<HTMLElement>
): void {
  if (e.key !== 'Enter') return;

  const target = e.target as HTMLElement | null;
  if (!target) return;

  const tag = target.tagName.toLowerCase();
  if (tag === 'button' || (tag === 'textarea' && e.shiftKey)) {
    return;
  }

  const form = target.closest('form');
  if (!form) return;

  const focusables = Array.from(
    form.querySelectorAll<HTMLElement>(
      'input:not([type="hidden"]):not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled]):not([readonly]), button[type="submit"]:not([disabled])'
    )
  ).filter((el) => el.offsetParent !== null && el.tabIndex !== -1);

  const idx = focusables.indexOf(target);
  if (idx === -1) return;

  e.preventDefault();
  const next = focusables[idx + 1];
  if (next) {
    next.focus();
    if (next instanceof HTMLInputElement && next.select) {
      next.select();
    }
  }
}
