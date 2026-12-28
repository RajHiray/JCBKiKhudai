import type { GameText } from '#content/text.ts';
import { element } from './dom.ts';
import { fill } from './format.ts';

const MOST_STARS = 3;

/** Stars are drawn for the eye and read out as the score. */
export const starsElement = ({ screens }: GameText, stars: number, points: number): HTMLElement =>
  element(
    'span',
    { class: 'stars', attributes: { role: 'img', 'aria-label': fill(screens.score, { points }) } },
    '★'.repeat(stars),
    element('span', { class: 'missing' }, '★'.repeat(MOST_STARS - stars)),
  );
