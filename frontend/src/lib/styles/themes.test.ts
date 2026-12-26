import { expect, it } from 'vitest';
import css from './themes.css?raw';

const variables = (selector: string) => {
  const block = css.slice(css.indexOf(selector)).split('}')[0];
  return [...block.matchAll(/(--[-a-z]+)\s*:/g)].map((match) => match[1]);
};

it('gives each variable of the light theme a dark value (FR-003)', () => {
  const light = variables("[data-theme='light']");
  expect(light.length).toBeGreaterThan(10);
  expect(variables("[data-theme='dark']")).toEqual(light);
});
