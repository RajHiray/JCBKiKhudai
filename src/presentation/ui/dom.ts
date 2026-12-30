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

/** A click this soon after a tap, in milliseconds, comes from the same finger. */
const SAME_TAP = 500;

export const button = (
  label: string,
  onClick: () => void,
  look: ButtonLook = 'plain',
  attributes: Readonly<Record<string, string>> = {},
): HTMLButtonElement => {
  let tappedAt = Number.NEGATIVE_INFINITY;
  const created = element(
    'button',
    { class: `button ${look}`, attributes: { type: 'button', ...attributes } },
    label,
  );
  created.addEventListener('click', ({ timeStamp }) => {
    if (timeStamp - tappedAt > SAME_TAP) onClick();
  });
  // Browsers send no click for a second finger while the first one holds a stick.
  created.addEventListener('pointerup', ({ pointerType, isPrimary, clientX, clientY, timeStamp }) => {
    const isSecondFinger = pointerType === 'touch' && !isPrimary;
    const isStillOver = created.contains(document.elementFromPoint(clientX, clientY));
    if (!isSecondFinger || !isStillOver || created.disabled) return;
    tappedAt = timeStamp;
    onClick();
  });
  return created;
};

/** The heading a screen starts with. It takes the focus, so screen readers announce the new screen. */
export const screenHeading = (title: string): HTMLHeadingElement =>
  element('h1', { attributes: { tabindex: '-1' } }, title);

export const setText = (target: HTMLElement, text: string): void => {
  if (target.textContent !== text) target.textContent = text;
};
