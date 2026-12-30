import type { RunMode } from '#domain/exercises/stage-run.ts';

/** Places in the game. Each has its own address, so the browser's and the phone's Back button work. */
export type Route =
  | { readonly name: 'controls' | 'input' | 'stages' | 'settings' | 'freeDig' }
  | { readonly name: 'lesson' | 'warmUp'; readonly stage: number }
  | { readonly name: 'play'; readonly stage: number; readonly mode: Exclude<RunMode, 'free'> };

const SIMPLE = {
  '#/controls': 'controls',
  '#/input': 'input',
  '#/stages': 'stages',
  '#/settings': 'settings',
  '#/free-dig': 'freeDig',
} as const;

export const toHash = (route: Route): string => {
  switch (route.name) {
    case 'lesson':
      return `#/stage/${route.stage}`;
    case 'warmUp':
      return `#/stage/${route.stage}/warm-up`;
    case 'play':
      return `#/stage/${route.stage}/${route.mode}`;
    default: {
      const found = Object.entries(SIMPLE).find(([, name]) => name === route.name);
      return found?.[0] ?? '#/stages';
    }
  }
};

export const fromHash = (hash: string): Route | null => {
  if (hash in SIMPLE) return { name: SIMPLE[hash as keyof typeof SIMPLE] };
  const [, number, action] = /^#\/stage\/(\d+)(?:\/([\w-]+))?$/.exec(hash) ?? [];
  if (number === undefined) return null;
  const stage = Number(number);
  switch (action) {
    case undefined:
      return { name: 'lesson', stage };
    case 'warm-up':
      return { name: 'warmUp', stage };
    case 'watch':
    case 'practise':
    case 'test':
      return { name: 'play', stage, mode: action };
    default:
      return null;
  }
};
