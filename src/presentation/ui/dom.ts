export type Child = Node | string | null | undefined | false;

interface ElementOptions {
  readonly class?: string;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly on?: { readonly [Name in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[Name]) => void };
}

/** Drops the children that are left out, so callers can write `isNeeded && element(...)`. */
const present = (children: readonly Child[]): (Node | string)[] =>
  children.filter((child) => child !== null && child !== undefined && child !== false);

export const replaceContent = (target: HTMLElement, ...children: readonly Child[]): void =>
  target.replaceChildren(...present(children));

/** Creates an element with its children. Text is always added as plain text, never as HTML. */
export const element = <Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  options: ElementOptions = {},
  ...children: readonly Child[]
): HTMLElementTagNameMap[Tag] => {
  const created = document.createElement(tag);
  if (options.class) created.className = options.class;
  for (const [name, value] of Object.entries(options.attributes ?? {})) created.setAttribute(name, value);
  for (const [name, listener] of Object.entries(options.on ?? {})) {
    created.addEventListener(name, listener as EventListener);
  }
  created.append(...present(children));
  return created;
};

export type ButtonLook = 'primary' | 'plain' | 'quiet';

export const button = (
  label: string,
  onClick: () => void,
  look: ButtonLook = 'plain',
  attributes: Readonly<Record<string, string>> = {},
): HTMLButtonElement =>
  element(
    'button',
    { class: `button ${look}`, attributes: { type: 'button', ...attributes }, on: { click: onClick } },
    label,
  );

/** Also reacts to a second finger. Browsers send no click for it while the first finger holds a stick. */
export const withSecondFinger = (target: HTMLButtonElement, onTap: () => void): HTMLButtonElement => {
  target.addEventListener('pointerup', ({ pointerType, isPrimary, clientX, clientY }) => {
    const isStillOver = target.contains(document.elementFromPoint(clientX, clientY));
    if (pointerType === 'touch' && !isPrimary && isStillOver) onTap();
  });
  return target;
};

/** The heading a screen starts with. It takes the focus, so screen readers announce the new screen. */
export const screenHeading = (title: string): HTMLHeadingElement =>
  element('h1', { attributes: { tabindex: '-1' } }, title);

export const setText = (target: HTMLElement, text: string): void => {
  if (target.textContent !== text) target.textContent = text;
};
