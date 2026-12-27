// The logical CSS rule (research R8): css-logical.test.ts and the guide RTL tests use this.

const physicalProperty =
  /^((scroll-)?(margin|padding)-(left|right)|border-(left|right)(-.+)?|border-(top|bottom)-(left|right)-radius|left|right)$/;
const sidedValue = /^(text-align(-last)?|float|clear)$/;
const boxShorthand = /^(scroll-)?(margin|padding|inset|border-(width|style|color))$/;

// Splits a value at spaces that are not inside parentheses.
const parts = (value: string) => value.match(/(?:[^\s()]|\((?:[^()]|\([^()]*\))*\))+/g) ?? [];

function isPhysical(property: string, value: string): boolean {
  if (physicalProperty.test(property)) return true;
  if (sidedValue.test(property)) return /\b(left|right)\b/.test(value);
  if (boxShorthand.test(property)) {
    // Four values are top, right, bottom, left. The two sides must be equal.
    const v = parts(value.replace('!important', ''));
    return v.length === 4 && v[1] !== v[3];
  }
  return false;
}

/** Gives each physical declaration in a block of CSS. */
export function findPhysical(css: string): string[] {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const declaration = /(?<=^|[;{}])\s*([-a-z]+)\s*:([^;{}]*)(?=[;}]|$)/gi;
  return [...code.matchAll(declaration)]
    .filter(([, property, value]) => isPhysical(property.toLowerCase(), value))
    .map(([match]) => match.trim());
}
