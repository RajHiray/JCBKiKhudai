import type { GameText } from '#content/text.ts';
import type { Gauge, Mistake } from '#domain/exercises/exercise.ts';
import type { CameraView, StageRun } from '#domain/exercises/stage-run.ts';
import { clamp, progressBetween } from '#shared/math.ts';
import { button, element, setText, withSecondFinger } from '../ui/dom.ts';
import { clockText, fill, progressText, taskText } from '../ui/format.ts';

const VIEWS: readonly CameraView[] = ['cab', 'side', 'top'];
const NOTICE_SECONDS = 2.8;

/** A bar showing a reading and the range to aim for. It works in every view, even where markers are hard to see. */
class GaugeView {
  readonly element: HTMLElement;
  readonly #text: GameText;
  readonly #name = element('span', { class: 'gauge-name' });
  readonly #zone = element('span', { class: 'gauge-zone' });
  readonly #needle = element('span', { class: 'gauge-needle' });
  readonly #meter = element(
    'div',
    { class: 'gauge-bar', attributes: { role: 'meter' } },
    this.#zone,
    this.#needle,
  );

  constructor(text: GameText) {
    this.#text = text;
    this.element = element('div', { class: 'gauge' }, this.#name, this.#meter);
  }

  show(gauge: Gauge | null): void {
    this.element.hidden = gauge === null;
    if (!gauge) return;
    const { key, value, min, max, from, to } = gauge;
    const place = (reading: number): number => progressBetween(min, max, reading) * 100;
    const name = this.#text.gauges[key];
    setText(this.#name, name);
    this.#zone.style.left = `${place(from)}%`;
    this.#zone.style.width = `${place(to) - place(from)}%`;
    this.#needle.style.left = `${place(value)}%`;
    this.#meter.classList.toggle('inside', value >= from && value <= to);
    for (const [attribute, reading] of [
      ['aria-valuemin', min],
      ['aria-valuemax', max],
      ['aria-valuenow', clamp(value, min, max)],
    ] as const) {
      this.#meter.setAttribute(attribute, reading.toFixed(1));
    }
    this.#meter.setAttribute('aria-label', name);
    this.#meter.dataset.from = String(from);
    this.#meter.dataset.to = String(to);
  }
}

export interface HudOptions {
  readonly text: GameText;
  readonly title: string;
  readonly mode: string;
  readonly view: CameraView;
  readonly isViewFixed: boolean;
  readonly onView: (view: CameraView) => void;
  readonly onPause: () => void;
}

/** Instructions and readings drawn over the 3D view. */
export class Hud {
  readonly element: HTMLElement;
  readonly #text: GameText;
  readonly #task = element('p', { class: 'task', attributes: { role: 'status' } });
  readonly #notice = element('p', { class: 'notice', attributes: { role: 'alert' } });
  readonly #progress = element('span', { class: 'reading progress' });
  readonly #load = element('span', { class: 'reading' });
  readonly #time = element('span', { class: 'reading' });
  readonly #gauge: GaugeView;
  #noticeLeft = 0;

  constructor({ text, title, mode, view, isViewFixed, onView, onPause }: HudOptions) {
    this.#text = text;
    this.#gauge = new GaugeView(text);
    const names: Record<CameraView, string> = {
      cab: text.screens.viewCab,
      side: text.screens.viewSide,
      top: text.screens.viewTop,
    };
    const viewButtons = VIEWS.map((name) => {
      const choose = (): void => {
        for (const [index, other] of viewButtons.entries()) {
          other.setAttribute('aria-pressed', String(VIEWS[index] === name));
        }
        onView(name);
      };
      const isChosen = { 'aria-pressed': String(name === view) };
      return withSecondFinger(button(names[name], choose, 'plain', isChosen), choose);
    });
    this.#notice.hidden = true;
    this.element = element(
      'div',
      { class: 'hud' },
      element(
        'div',
        { class: 'hud-top' },
        element(
          'div',
          { class: 'hud-title' },
          element('strong', {}, title),
          element('span', {}, mode),
          element('div', { class: 'readings' }, this.#progress, this.#time, this.#load),
        ),
        element('div', { class: 'hud-middle' }, this.#task, this.#notice, this.#gauge.element),
        element(
          'div',
          { class: 'hud-buttons' },
          !isViewFixed && element('div', { class: 'view-buttons' }, ...viewButtons),
          withSecondFinger(button(text.screens.pause, onPause), onPause),
        ),
      ),
    );
  }

  notice(mistake: Mistake, isSerious: boolean): void {
    setText(this.#notice, this.#text.mistakes[mistake]);
    this.#notice.classList.toggle('serious', isSerious);
    this.#notice.hidden = false;
    this.#noticeLeft = NOTICE_SECONDS;
  }

  update({ exercise, observation, status }: StageRun, seconds: number): void {
    const { screens } = this.#text;
    // Questions show their own heading, and a finished stage has nothing left to do.
    const hasTask = status === 'running' && exercise.procedure === null;
    if (hasTask) setText(this.#task, taskText(this.#text, exercise.task));
    this.#task.hidden = !hasTask;
    this.#task.classList.toggle('urgent', exercise.task.key === 'stopForPerson');
    setText(this.#progress, progressText(this.#text, exercise.progress));
    setText(this.#time, clockText(observation.time));
    setText(this.#load, fill(screens.load, { load: Math.round(Math.min(1, observation.load) * 100) }));
    this.#load.hidden = observation.load < 0.01;
    this.#gauge.show(exercise.gaugeFor(observation));
    this.#noticeLeft -= seconds;
    if (this.#noticeLeft <= 0) this.#notice.hidden = true;
  }
}
