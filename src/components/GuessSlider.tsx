import { useRef, type KeyboardEvent, type PointerEvent } from 'react';

interface Props {
  /** Chosen value (0–100), or null while the player has not chosen anything yet. */
  value: number | null;
  onChange: (value: number, source: 'keyboard' | 'pointer') => void;
  /** Called when a pointer drag ends, so the page can announce the final value once. */
  onPointerCommit?: (value: number) => void;
  disabled?: boolean;
  labelId: string;
  hintId?: string;
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));

/**
 * Percentage slider that starts with NO value: no thumb, no number, no 50 % position.
 * A native <input type="range"> always holds a value, hence this ARIA slider.
 *
 * Keyboard: arrows ±1, Page Up/Down ±10, Home 0, End 100.
 * Pointer and touch: press or drag anywhere on the bar.
 * While nothing is chosen, aria-valuenow is 0 (required by ARIA) and
 * aria-valuetext says "No value chosen yet", which is what screen readers read.
 */
export function GuessSlider({ value, onChange, onPointerCommit, disabled = false, labelId, hintId }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const last = useRef<number | null>(value);
  last.current = value;

  const fromPointer = (clientX: number): number | null => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return null;
    return Math.round(clamp(((clientX - rect.left) / rect.width) * 100));
  };

  const set = (v: number, source: 'keyboard' | 'pointer') => {
    const next = clamp(Math.round(v));
    if (next !== last.current) {
      last.current = next;
      onChange(next, source);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const base = value ?? 0;
    let next: number | null = null;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        next = value === null ? 1 : base + 1;
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        next = base - 1;
        break;
      case 'PageUp':
        next = base + 10;
        break;
      case 'PageDown':
        next = base - 10;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = 100;
        break;
      default:
        return;
    }
    e.preventDefault();
    if (value === null) {
      // First key press always chooses a value, even if it is the same number as the hidden default.
      last.current = null;
    }
    set(next, 'keyboard');
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const v = fromPointer(e.clientX);
    if (v === null) return;
    dragging.current = true;
    ref.current?.setPointerCapture?.(e.pointerId);
    ref.current?.focus();
    if (value === null) last.current = null;
    set(v, 'pointer');
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current || disabled) return;
    const v = fromPointer(e.clientX);
    if (v !== null) set(v, 'pointer');
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    ref.current?.releasePointerCapture?.(e.pointerId);
    if (last.current !== null) onPointerCommit?.(last.current);
  };

  const chosen = value !== null;
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-labelledby={labelId}
      aria-describedby={hintId}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={chosen ? value : 0}
      aria-valuetext={chosen ? `${value}%` : 'No value chosen yet'}
      aria-orientation="horizontal"
      aria-disabled={disabled || undefined}
      className={`guess-slider${chosen ? ' is-chosen' : ' is-empty'}${disabled ? ' is-disabled' : ''}`}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <span className="guess-slider__track" aria-hidden="true">
        {chosen && <span className="guess-slider__fill" style={{ width: `${value}%` }} />}
      </span>
      {chosen && <span className="guess-slider__thumb" aria-hidden="true" style={{ left: `${value}%` }} />}
    </div>
  );
}
