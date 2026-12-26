// The state changes of the guide (006 data-model.md "State transitions"). Each function gives
// a patch for `saveGuide`. The current step moves only when the writer calls one (FR-007).
import type { GuideState, StatePatch, Trial } from '../api';
import type { StepState } from './types';

const clamp = (n: number): number => Math.min(Math.max(n, 1), 9);

/** The states with the state of step `n` changed. */
const withState = (states: string, n: number, value: StepState): string =>
  states.slice(0, n - 1) + value + states.slice(n);

const leave = (s: GuideState, value: StepState): StatePatch => ({
  stepStates: withState(s.stepStates, s.currentStep, value),
  currentStep: clamp(s.currentStep + 1),
});

export const turnOn = (_s: GuideState): StatePatch => ({ enabled: true });

export const turnOff = (_s: GuideState): StatePatch => ({ enabled: false });

export const markDone = (s: GuideState): StatePatch => ({
  ...leave(s, 'd'),
  // In the outline phase, the essay stays hidden until the writer ends the phase (FR-029).
  ...(s.currentStep === 8 && s.rebuildPhase !== 'outline' ? { clearRebuild: true } : {}),
});

export const skip = (s: GuideState): StatePatch => leave(s, 's');

export const markNotDone = (s: GuideState, n: number): StatePatch => ({
  stepStates: withState(s.stepStates, n, 'n'),
});

export const open = (_s: GuideState, n: number): StatePatch => ({ currentStep: clamp(n) });

export const back = (s: GuideState): StatePatch => open(s, s.currentStep - 1);

export const forward = (s: GuideState): StatePatch => open(s, s.currentStep + 1);

export const restart = (): StatePatch => ({ restart: true });

/** "Outline done", and "Show essay" after its confirmation. */
export const endRebuildOutline = (): StatePatch => ({ rebuildPhase: 'place' });

export const startTrial = (trial: Trial): StatePatch => ({ trial });

export const answerFinished = (
  s: GuideState,
  clearlyBetter: boolean,
  nowMs: number,
): StatePatch =>
  clearlyBetter
    ? { clearTrial: true }
    : { clearTrial: true, finishedAt: nowMs, stepStates: withState(s.stepStates, 9, 'd') };

export const removeFinished = (s: GuideState): StatePatch => ({
  clearFinished: true,
  stepStates: withState(s.stepStates, 9, 'n'),
});
