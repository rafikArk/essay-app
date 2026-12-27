// WebKitGTK binds no undo key in a text field (008 T048). Its execCommand('undo') uses one stack
// for the whole page, so it can change the essay from the title. Each field has its own history.
import { isModKey } from '../shortcuts';

type Field = HTMLInputElement | HTMLTextAreaElement;
type State = { value: string; start: number; end: number };
type Kind = 'type' | 'delete' | 'other';
type History = { undo: State[]; redo: State[]; last: State; kind: Kind };

const STEPS = 200;

const stateOf = (field: Field): State => ({
  value: field.value,
  start: field.selectionStart!,
  end: field.selectionEnd!,
});

// A checkbox or a number field has no selection, so it has no history here.
const isField = (target: EventTarget | null): target is Field =>
  (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) &&
  target.selectionStart !== null;

function kindOf(inputType: string): Kind {
  if (inputType === 'insertText' || inputType === 'insertCompositionText') return 'type';
  return /^delete(Content|Word)/.test(inputType) ? 'delete' : 'other';
}

/** True if the change removed one combining mark. Each mark is one step, as in the essay. */
function removedMark(before: string, after: string): boolean {
  if (before.length - after.length !== 1) return false;
  let at = 0;
  while (at < after.length && before[at] === after[at]) at++;
  return /\p{Mn}/u.test(before[at]!);
}

/** Adds Ctrl+Z, Ctrl+Shift+Z, and Ctrl+Y to the plain fields. */
export function guardFieldUndo(target: Window): () => void {
  const histories = new WeakMap<Field, History>();
  let applying = false;

  /** The history of a field. If the app set a new text, the old steps do not fit it. */
  function historyOf(field: Field): History {
    let history = histories.get(field);
    if (!history || history.last.value !== field.value) {
      history = { undo: [], redo: [], last: stateOf(field), kind: 'other' };
      histories.set(field, history);
    }
    return history;
  }

  function beforeinput(event: Event): void {
    const field = event.target;
    if (!isField(field)) return;
    const history = historyOf(field);
    const now = stateOf(field);
    // The writer moved the caret or made a selection, so a new step starts.
    if (now.start !== history.last.start || now.end !== history.last.end) history.kind = 'other';
    history.last = now;
  }

  function input(event: Event): void {
    const field = event.target;
    if (applying || !isField(field)) return;
    const history = histories.get(field);
    if (!history) return;
    const before = history.last;
    if (before.value === field.value) return;
    const { inputType = '', data } = event as InputEvent;
    const kind = removedMark(before.value, field.value) ? 'other' : kindOf(inputType);
    // A space starts a new step, so one undo does not remove a whole sentence.
    const joins =
      kind !== 'other' && kind === history.kind && before.start === before.end && !/^\s/.test(data ?? '');
    if (!joins) history.undo.push(before);
    if (history.undo.length > STEPS) history.undo.shift();
    history.redo = [];
    history.kind = kind;
    history.last = stateOf(field);
  }

  function keydown(event: KeyboardEvent): void {
    // The outline and the Reorder mode take these keys for the essay history.
    if (event.defaultPrevented || event.isComposing) return;
    const back = isModKey(event, 'z');
    if (!back && !isModKey(event, 'z', true) && !isModKey(event, 'y')) return;
    const field = event.target;
    if (!isField(field) || field.readOnly) return;
    event.preventDefault();
    const history = historyOf(field);
    const next = (back ? history.undo : history.redo).pop();
    if (!next) return;
    (back ? history.redo : history.undo).push(stateOf(field));
    history.last = next;
    history.kind = 'other';
    field.value = next.value;
    field.setSelectionRange(next.start, next.end);
    // The field saves its text on an input event.
    applying = true;
    field.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: back ? 'historyUndo' : 'historyRedo' }),
    );
    applying = false;
  }

  // The capture phase reads the text before a change. The input listener runs after the field,
  // which can clean the text.
  target.addEventListener('beforeinput', beforeinput, true);
  target.addEventListener('input', input);
  target.addEventListener('keydown', keydown);
  return () => {
    target.removeEventListener('beforeinput', beforeinput, true);
    target.removeEventListener('input', input);
    target.removeEventListener('keydown', keydown);
  };
}
