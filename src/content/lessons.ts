import type { Movement } from '#domain/controls/movements.ts';

/** Movements each stage teaches. The lesson shows the stick move for them in the player's own pattern. */
export const LESSON_MOVEMENTS: Readonly<Record<number, readonly Movement[]>> = {
  0: [],
  1: ['boomUp', 'boomDown'],
  2: ['dipperOut', 'dipperIn'],
  3: ['bucketCurl', 'bucketUncurl'],
  4: ['swingLeft', 'swingRight'],
  5: ['boomUp', 'boomDown', 'swingLeft', 'swingRight'],
  6: ['dipperIn', 'boomUp', 'boomDown', 'bucketUncurl'],
  7: ['dipperOut', 'dipperIn', 'bucketCurl', 'bucketUncurl', 'boomDown'],
  8: ['bucketUncurl', 'boomDown', 'boomUp'],
  9: ['boomDown', 'dipperIn', 'bucketCurl', 'boomUp'],
  10: ['dipperIn', 'bucketCurl', 'boomUp', 'swingLeft', 'bucketUncurl', 'swingRight'],
  11: ['boomDown', 'dipperIn', 'bucketCurl', 'boomUp', 'swingLeft', 'bucketUncurl'],
  12: [],
};
