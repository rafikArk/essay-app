import { describe, expect, it } from 'vitest';
import type { GuideState, Trial } from '../api';
import * as t from './transitions';

const state = (change: Partial<GuideState> = {}): GuideState => ({
  sheetId: 1,
  enabled: true,
  currentStep: 1,
  stepStates: 'nnnnnnnnn',
  step7DoneAt: null,
  finishedAt: null,
  rebuildPhase: null,
  trial: null,
  readingList: '',
  updatedAt: 0,
  ...change,
});

const trial: Trial = { kind: 'sentence', ref: 'sent00000001', startedAt: 1 };

describe('guide on and off', () => {
  it('changes the enabled value only', () => {
    expect(t.turnOn(state({ enabled: false }))).toEqual({ enabled: true });
    expect(t.turnOff(state())).toEqual({ enabled: false });
  });

  it('starts again (FR-009)', () => {
    expect(t.restart()).toEqual({ restart: true });
  });
});

describe('one step', () => {
  it('marks the step and makes the next step current', () => {
    expect(t.markDone(state())).toEqual({ stepStates: 'dnnnnnnnn', currentStep: 2 });
    expect(t.skip(state({ currentStep: 3 }))).toEqual({ stepStates: 'nnsnnnnnn', currentStep: 4 });
  });

  it('keeps step 9 current', () => {
    const last = state({ currentStep: 9 });
    expect(t.markDone(last)).toEqual({ stepStates: 'nnnnnnnnd', currentStep: 9 });
    expect(t.skip(last)).toEqual({ stepStates: 'nnnnnnnns', currentStep: 9 });
  });

  it('ends the rebuild on Mark done of step 8 only', () => {
    expect(t.markDone(state({ currentStep: 8, rebuildPhase: 'place' }))).toEqual({
      stepStates: 'nnnnnnndn',
      currentStep: 9,
      clearRebuild: true,
    });
    expect(t.skip(state({ currentStep: 8 }))).not.toHaveProperty('clearRebuild');
    // In the outline phase, only "Outline done" and "Show essay" show the essay (FR-029).
    expect(t.markDone(state({ currentStep: 8, rebuildPhase: 'outline' }))).not.toHaveProperty(
      'clearRebuild',
    );
    expect(t.markDone(state({ currentStep: 7 }))).not.toHaveProperty('clearRebuild');
  });

  it('marks a step as not done, and keeps the current step', () => {
    expect(t.markNotDone(state({ currentStep: 5, stepStates: 'ddnnnnnnn' }), 2)).toEqual({
      stepStates: 'dnnnnnnnn',
    });
  });

  it('opens a step, and goes back and forward, with no state change', () => {
    const at = state({ currentStep: 4 });
    expect(t.open(at, 7)).toEqual({ currentStep: 7 });
    expect(t.back(at)).toEqual({ currentStep: 3 });
    expect(t.forward(at)).toEqual({ currentStep: 5 });
    expect(t.back(state())).toEqual({ currentStep: 1 });
    expect(t.forward(state({ currentStep: 9 }))).toEqual({ currentStep: 9 });
  });
});

describe('rebuild, trial, and finished mark', () => {
  it('goes to placement at the end of the new outline', () => {
    expect(t.endRebuildOutline()).toEqual({ rebuildPhase: 'place' });
  });

  it('stores a trial', () => {
    expect(t.startTrial(trial)).toEqual({ trial });
  });

  it('clears the trial when the new version is clearly better', () => {
    expect(t.answerFinished(state({ trial }), true, 500)).toEqual({ clearTrial: true });
  });

  it('marks the essay as finished when the new version is not clearly better', () => {
    expect(t.answerFinished(state({ trial, stepStates: 'ddddddddn' }), false, 500)).toEqual({
      clearTrial: true,
      finishedAt: 500,
      stepStates: 'ddddddddd',
    });
  });

  it('removes the finished mark', () => {
    expect(t.removeFinished(state({ finishedAt: 500, stepStates: 'ddddddddd' }))).toEqual({
      clearFinished: true,
      stepStates: 'ddddddddn',
    });
  });
});
