import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { FIRST_BUTTONS, FIRST_QUESTION, STAGE_MAP } from './steps.ts';

interface Visit {
  readonly press?: readonly string[];
  /** Text that must be on the screen afterwards. */
  readonly expects: string;
  /** File name of the screenshot. */
  readonly picture: string;
}

/** Opens an app, presses buttons, checks what it shows, and closes it again. */
const visit = (app: string, { press = [], expects, picture }: Visit): void => {
  const script = resolve('tests/apps/use-windows-app.ps1');
  const file = test.info().outputPath(`${picture}.png`);
  const options = ['-App', app, '-Expect', expects, '-Picture', file];
  if (press.length > 0) options.push('-Press', press.join('|'));
  const { status, stdout, stderr } = spawnSync('powershell', ['-NoProfile', '-File', script, ...options], {
    encoding: 'utf8',
  });
  expect(status, `${stdout}${stderr}`).toBe(0);
};

// The installed app keeps its data in the same place as the portable one, so it continues where that one stopped.
test.describe.configure({ mode: 'serial' });

test('the portable app works and remembers the player', () => {
  const app = resolve('JCBkiKhudai-portable.exe');
  visit(app, { press: FIRST_BUTTONS, expects: FIRST_QUESTION, picture: 'first-question' });
  visit(app, { expects: STAGE_MAP, picture: 'opened-again' });
});

test('the installer installs an app that opens', () => {
  // "/S" installs without asking anything.
  const { status, error } = spawnSync(resolve('JCBkiKhudai-setup.exe'), ['/S']);
  expect({ status, error }).toEqual({ status: 0, error: undefined });
  const app = join(process.env.LOCALAPPDATA ?? '', 'JCBkiKhudai', 'jcbkikhudai.exe');
  visit(app, { expects: STAGE_MAP, picture: 'installed' });
});
