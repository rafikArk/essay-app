import { expect, it } from 'vitest';
import { groupIcons } from './groupIcons';
import styles from '../../../../../internal/library/styles.go?raw';

const goList = (name: RegExp) =>
  [
    ...styles
      .split(name)[1]
      .split('}')[0]
      .matchAll(/"(\w+)"/g),
  ].map((match) => match[1]);

it('has one icon and one color for each name that Go accepts', () => {
  expect(Object.keys(groupIcons)).toEqual(goList(/groupIcons\s+= \[\]string\{/));
});
