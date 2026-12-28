import {
  type PatternName,
  type Settings,
  TOUCH_STICK_LIMITS,
  type TOUCH_STICK_MODES,
  type TouchStickSettings,
} from '#application/settings.ts';
import { button, element, screenHeading } from '../ui/dom.ts';
import { controlsOf, type GameContext, type Screen } from './screen.ts';

interface SliderOptions {
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
  readonly onChange: (value: number) => void;
}

const slider = ({ label, min, max, step, value, onChange }: SliderOptions): HTMLElement => {
  const range = element('input', {
    attributes: {
      type: 'range',
      min: String(min),
      max: String(max),
      step: String(step),
      value: String(value),
    },
    on: { input: () => onChange(Number(range.value)) },
  });
  return element('label', { class: 'field' }, label, range);
};

interface ChoiceOptions<Value extends string> {
  readonly label: string;
  readonly options: Readonly<Record<Value, string>>;
  readonly value: Value;
  readonly onChange: (value: Value) => void;
}

const choice = <Value extends string>({
  label,
  options,
  value,
  onChange,
}: ChoiceOptions<Value>): HTMLElement => {
  const values = Object.keys(options) as Value[];
  const select = element('select', { on: { change: () => onChange(select.value as Value) } });
  for (const name of values) {
    const option = element('option', { attributes: { value: name } }, options[name]);
    option.selected = name === value;
    select.append(option);
  }
  return element('label', { class: 'field' }, label, select);
};

export const settingsScreen = (context: GameContext): Screen => {
  const { text, settings, progress, touch, sound } = context;
  const { screens } = text;
  const controls = controlsOf(context);
  const { touchSticks, volume, detail, isEverythingOpen } = settings.current;
  const patterns: Record<PatternName, string> = {
    sae: screens.patternSae,
    iso: screens.patternIso,
    custom: screens.patternCustom,
  };

  const changeSticks = (change: Partial<TouchStickSettings>): void =>
    settings.update({ touchSticks: { ...settings.current.touchSticks, ...change } });
  const stickSlider = (label: string, name: keyof typeof TOUCH_STICK_LIMITS): HTMLElement =>
    slider({
      label,
      ...TOUCH_STICK_LIMITS[name],
      step: 4,
      value: touchSticks[name],
      onChange: (value) => changeSticks({ [name]: value }),
    });

  const openAll = element('input', {
    attributes: { type: 'checkbox' },
    on: { change: () => settings.update({ isEverythingOpen: openAll.checked }) },
  });
  openAll.checked = isEverythingOpen;

  let isSure = false;
  const reset = button(screens.settingsReset, () => {
    if (isSure) progress.reset();
    reset.textContent = isSure ? screens.settingsResetDone : screens.settingsResetSure;
    reset.disabled = isSure;
    isSure = true;
  });

  touch.setLabels(text, null);
  touch.centre();
  touch.setVisible(true);

  return {
    element: element(
      'main',
      { class: 'page with-sticks preview' },
      element(
        'div',
        { class: 'card stack' },
        screenHeading(screens.settings),
        element('h2', {}, screens.settingsControls),
        element(
          'div',
          { class: 'row' },
          element('span', {}, patterns[controls.name]),
          !controls.isConfirmed && element('span', { class: 'badge warning' }, screens.notConfirmed),
        ),
        element(
          'div',
          { class: 'choices' },
          button(screens.settingsChangeControls, () => context.go({ name: 'controls' })),
          button(screens.settingsInput, () => context.go({ name: 'input' })),
        ),
        element('h2', {}, screens.settingsTouch),
        choice<(typeof TOUCH_STICK_MODES)[number]>({
          label: screens.settingsTouchShow,
          options: {
            auto: screens.settingsTouchAuto,
            always: screens.settingsTouchAlways,
            never: screens.settingsTouchNever,
          },
          value: touchSticks.show,
          onChange: (show) => changeSticks({ show }),
        }),
        stickSlider(screens.settingsSize, 'size'),
        stickSlider(screens.settingsSide, 'side'),
        stickSlider(screens.settingsBottom, 'bottom'),
        element('h2', {}, `${screens.settingsVolume} / ${screens.settingsDetail}`),
        slider({
          label: screens.settingsVolume,
          min: 0,
          max: 1,
          step: 0.05,
          value: volume,
          onChange: (value) => {
            settings.update({ volume: value });
            sound.play('right');
          },
        }),
        choice<Settings['detail']>({
          label: screens.settingsDetail,
          options: { high: screens.settingsDetailHigh, low: screens.settingsDetailLow },
          value: detail,
          onChange: (value) => settings.update({ detail: value }),
        }),
        element('label', { class: 'check' }, openAll, screens.settingsOpenAll),
        reset,
        button(screens.toMap, () => context.go({ name: 'stages' }), 'primary'),
      ),
      touch.element,
    ),
    dispose: () => touch.setVisible(false),
  };
};
