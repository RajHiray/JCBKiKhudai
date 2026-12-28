import type { GameText } from '#content/text.ts';
import type { StickMove } from '#domain/controls/pattern.ts';
import type { Progress, Task } from '#domain/exercises/exercise.ts';

/** Puts values into the {named} places of a sentence. */
export const fill = (sentence: string, values: Readonly<Record<string, string | number>>): string =>
  sentence.replace(/\{(\w+)\}/g, (place, name: string) => String(values[name] ?? place));

export const stickMoveText = (
  { screens, sides, directions }: GameText,
  { side, direction }: StickMove,
): string => fill(screens.stickMove, { side: sides[side], direction: directions[direction] });

export const taskText = ({ tasks, targets, paths }: GameText, { key, values = {} }: Task): string =>
  fill(tasks[key], {
    ...values,
    ...(values.target && { target: targets[values.target] }),
    ...(values.path && { path: paths[values.path] }),
  });

export const timesText = ({ screens }: GameText, count: number): string =>
  count === 1 ? screens.once : fill(screens.times, { count });

export const progressText = ({ screens }: GameText, { done, total, unit }: Progress): string => {
  if (unit === 'percent') return `${done}%`;
  return total === 0 ? fill(screens.buckets, { done }) : `${done} / ${total}`;
};

export const clockText = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
