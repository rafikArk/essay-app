import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ExportRequest, ExportResult } from '../api/export';
import { setLanguage } from '../i18n';
import ExportDialog from './ExportDialog.svelte';

const calls = vi.hoisted(() => [] as string[]);
const go = vi.hoisted(() => ({
  pdf: false,
  requests: [] as ExportRequest[],
  result: null as unknown as () => Promise<ExportResult>,
}));

vi.mock('../api/export', () => ({
  exportDefaults: async () => ({ paper: 'letter', pdfAvailable: go.pdf }),
  exportSheet: (request: ExportRequest) => {
    calls.push('export');
    go.requests.push(request);
    return go.result();
  },
}));
vi.mock('../stores/sheet', () => ({ flush: async () => void calls.push('flush') }));

let target: HTMLElement;
let app: ReturnType<typeof mount> | undefined;
const onclose = vi.fn();
const ondone = vi.fn();

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i++) await tick();
  flushSync();
}

async function open(title = 'My essay'): Promise<void> {
  target = document.body.appendChild(document.createElement('div'));
  app = mount(ExportDialog, { target, props: { sheet: { id: 7, title }, onclose, ondone } });
  await settle();
}

function close(): void {
  if (app) unmount(app);
  app = undefined;
  target.remove();
}

const find = <T extends Element>(selector: string) => target.querySelector<T>(selector)!;
const formats = () =>
  [...target.querySelectorAll<HTMLOptionElement>('select[name="format"] option')].map(
    (option) => option.value,
  );

async function choose(format: string): Promise<void> {
  const select = find<HTMLSelectElement>('select[name="format"]');
  select.value = format;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await settle();
}

async function submit(): Promise<void> {
  find<HTMLButtonElement>('button[type="submit"]').click();
  await settle();
}

beforeEach(() => {
  setLanguage('en');
  calls.length = 0;
  go.pdf = false;
  go.requests = [];
  go.result = async () => ({ path: '/home/w/My essay.docx', canceled: false });
  vi.clearAllMocks();
});

afterEach(close);

it('starts with DOCX and both include options off', async () => {
  await open();
  expect(find('h2').textContent).toContain('My essay');
  expect(formats()).toEqual(['docx', 'html', 'md', 'txt']);
  expect(find<HTMLSelectElement>('select[name="format"]').value).toBe('docx');
  const boxes = [...target.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
  expect(boxes.map((box) => box.checked)).toEqual([false, false]);
  expect(document.activeElement).toBe(find('select[name="format"]'));
});

it('saves the essay before the export, then closes with the file name', async () => {
  await open();
  find<HTMLInputElement>('input[name="includeNotes"]').click();
  await submit();
  expect(calls).toEqual(['flush', 'export']);
  expect(go.requests[0]).toEqual({
    sheetId: 7,
    format: 'docx',
    includeOutline: false,
    includeNotes: true,
    paper: 'letter',
    fallbackName: 'Untitled',
  });
  expect(ondone).toHaveBeenCalledWith('My essay.docx');
  expect(onclose).toHaveBeenCalled();
});

it('shows a busy button and ignores a second press', async () => {
  let answer!: (result: ExportResult) => void;
  go.result = () => new Promise((resolve) => (answer = resolve));
  await open();
  await submit();
  const button = find<HTMLButtonElement>('button[type="submit"]');
  expect(button.getAttribute('aria-busy')).toBe('true');
  expect(button.getAttribute('aria-disabled')).toBe('true');
  await submit();
  expect(go.requests).toHaveLength(1);
  answer({ path: '', canceled: true });
  await settle();
  expect(button.getAttribute('aria-busy')).toBe('false');
});

it('stays open when the writer cancels the save dialog', async () => {
  go.result = async () => ({ path: '', canceled: true });
  await open();
  await submit();
  expect(onclose).not.toHaveBeenCalled();
  expect(ondone).not.toHaveBeenCalled();
});

it('shows an error dialog, and OK goes back to the export dialog', async () => {
  go.result = () => Promise.reject({ code: 'export_write', detail: 'read-only folder' });
  await open();
  await submit();
  const alert = find('[role="alertdialog"]');
  expect(alert.textContent).toContain('read-only folder');
  expect(alert.querySelectorAll('button')).toHaveLength(1);
  alert.querySelector('button')!.click();
  await settle();
  expect(target.querySelector('[role="alertdialog"]')).toBeNull();
  expect(onclose).not.toHaveBeenCalled();
});

it('hides PDF and the paper size when the app cannot make a PDF (FR-050)', async () => {
  await open();
  expect(formats()).not.toContain('pdf');
  expect(target.querySelector('select[name="paper"]')).toBeNull();
});

it('shows the paper size for PDF, and keeps the last format of the session', async () => {
  go.pdf = true;
  await open();
  expect(formats()).toEqual(['docx', 'pdf', 'html', 'md', 'txt']);
  expect(target.querySelector('select[name="paper"]')).toBeNull();
  await choose('pdf');
  expect(find<HTMLSelectElement>('select[name="paper"]').value).toBe('letter');
  go.result = async () => ({ path: 'C:\\w\\a.pdf', canceled: false });
  await submit();
  expect(ondone).toHaveBeenCalledWith('a.pdf');
  close();

  await open();
  expect(find<HTMLSelectElement>('select[name="format"]').value).toBe('pdf');
  close();

  // With no PDF, the last format PDF gives DOCX.
  go.pdf = false;
  await open();
  expect(find<HTMLSelectElement>('select[name="format"]').value).toBe('docx');
});
