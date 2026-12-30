import { STAGES } from '#content/stages.ts';
import { type Commands, NO_COMMANDS } from '#domain/controls/movements.ts';
import { type ControlPattern, commandsFromSticks, sticksFromCommands } from '#domain/controls/pattern.ts';
import { type RunMode, type StageDefinition, StageRun } from '#domain/exercises/stage-run.ts';
import { expertFor } from '#domain/experts/expert.ts';
import { type ArmPose, poseForTeeth, type ToothTarget } from '#domain/machine/geometry.ts';
import { type Observation, type SiteEvent, TICK } from '#domain/worksite/observation.ts';
import type { Worksite } from '#domain/worksite/worksite.ts';
import { seededRandom } from '#shared/random.ts';

export const stageById = (id: number): StageDefinition => {
  const stage = STAGES.find((candidate) => candidate.id === id);
  if (!stage) throw new Error(`No stage ${id}`);
  return stage;
};

export const poseAt = (target: ToothTarget): ArmPose => {
  const pose = poseForTeeth(target);
  if (!pose) throw new Error('Target is out of reach');
  return pose;
};

/** Holds the same commands for a while and returns the last observation with every event seen. */
export const hold = (
  site: Worksite,
  commands: Partial<Commands>,
  seconds: number,
): Observation & { readonly seen: readonly SiteEvent[] } => {
  const seen: SiteEvent[] = [];
  let latest = site.look();
  for (let tick = 0; tick < Math.round(seconds / TICK); tick += 1) {
    latest = site.step({ ...NO_COMMANDS, ...commands });
    seen.push(...latest.events);
  }
  return { ...latest, seen };
};

/** Lets the expert do a stage through real stick positions, the way a player would. */
export const runWithExpert = (
  stage: StageDefinition,
  mode: RunMode,
  pattern: ControlPattern,
  onStep?: (run: StageRun) => void,
): StageRun => {
  const longest = 900;
  const run = new StageRun(stage, mode, seededRandom(7));
  const expert = expertFor(run.exercise);
  while (run.status === 'running' && run.observation.time < longest) {
    onStep?.(run);
    const question = run.exercise.procedure;
    if (question?.expected) run.answer(question.expected);
    else run.step(commandsFromSticks(sticksFromCommands(expert(run.observation), pattern), pattern));
  }
  return run;
};
