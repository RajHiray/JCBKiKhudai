import { FREE_DIG } from '#content/stages.ts';
import { controlCheckScreen } from './screens/control-check.ts';
import { inputCheckScreen } from './screens/input-check.ts';
import { lessonScreen } from './screens/lesson.ts';
import { playScreen } from './screens/play.ts';
import { type GameContext, isFreeDigOpen, isStageOpen, type Screen } from './screens/screen.ts';
import { settingsScreen } from './screens/settings.ts';
import { stageMapScreen } from './screens/stage-map.ts';
import { warmUpScreen } from './screens/warm-up.ts';
import { SiteView } from './three/site-view.ts';
import { fromHash, type Route, toHash } from './ui/routes.ts';
import type { TouchSticks } from './ui/touch-sticks.ts';

type Services = Omit<GameContext, 'touch' | 'site' | 'go' | 'back'> & { readonly touch: TouchSticks };

/** Shows one screen at a time and keeps it moving. */
export class App {
  readonly #root: HTMLElement;
  readonly #context: GameContext;
  #screen: Screen | null = null;
  #site: SiteView | null | undefined;
  #lastFrame = 0;

  constructor(root: HTMLElement, services: Services) {
    this.#root = root;
    this.#context = {
      ...services,
      site: () => this.#openSite(),
      go: (route) => this.#go(route),
      back: () => window.history.back(),
    };
  }

  start(): void {
    const { settings, touch, sound } = this.#context;
    settings.watch(({ touchSticks, volume }) => {
      touch.setLayout(touchSticks);
      sound.setVolume(volume);
    });
    window.addEventListener('hashchange', () => this.#show());
    this.#show();
    requestAnimationFrame((now) => this.#draw(now));
  }

  #go(route: Route): void {
    const hash = toHash(route);
    if (window.location.hash === hash) this.#show();
    else window.location.hash = hash;
  }

  #show(): void {
    const wanted = fromHash(window.location.hash) ?? { name: 'stages' };
    this.#screen?.dispose?.();
    this.#screen = this.#open(this.#allowed(wanted));
    this.#root.replaceChildren(this.#screen.element);
    window.scrollTo(0, 0);
    this.#screen.element.querySelector<HTMLElement>('h1')?.focus();
  }

  /** Sends the player to the control check first, and away from stages that are still closed. */
  #allowed(route: Route): Route {
    if (!this.#context.settings.current.controls) return { name: 'controls' };
    if (route.name === 'freeDig') return isFreeDigOpen(this.#context) ? route : { name: 'stages' };
    if (!('stage' in route)) return route;
    const isKnown = this.#context.stages.some(({ id }) => id === route.stage);
    return isKnown && isStageOpen(this.#context, route.stage) ? route : { name: 'stages' };
  }

  #open(route: Route): Screen {
    const context = this.#context;
    const stage = 'stage' in route ? context.stages.find(({ id }) => id === route.stage) : undefined;
    switch (route.name) {
      case 'controls':
        return controlCheckScreen(context);
      case 'input':
        return inputCheckScreen(context);
      case 'settings':
        return settingsScreen(context);
      case 'freeDig':
        return playScreen(context, FREE_DIG, 'free');
      case 'warmUp':
        return warmUpScreen(context, route.stage);
      case 'lesson':
        return stage ? lessonScreen(context, stage) : stageMapScreen(context);
      case 'play':
        return stage ? playScreen(context, stage, route.mode) : stageMapScreen(context);
      case 'stages':
        return stageMapScreen(context);
    }
  }

  /** The 3D view is only made when a stage needs it, and then kept until the picture quality changes. */
  #openSite(): SiteView | null {
    const { detail } = this.#context.settings.current;
    if (this.#site === undefined || (this.#site && this.#site.detail !== detail)) {
      this.#site?.dispose();
      try {
        this.#site = new SiteView(detail);
      } catch {
        this.#site = null;
      }
    }
    return this.#site;
  }

  #draw(now: number): void {
    const seconds = Math.max(0, (now - this.#lastFrame) / 1000);
    this.#lastFrame = now;
    this.#screen?.update?.(Math.min(seconds, 0.25));
    requestAnimationFrame((next) => this.#draw(next));
  }
}
