// The bound Go calls of the fake library (mockApp.ts). Import this file before the app.
import { vi } from 'vitest';

vi.mock('../../../wailsjs/runtime/runtime', async () => (await import('./mockApp')).runtime);
vi.mock('../../../wailsjs/go/settings/Service', async () => {
  return (await import('./mockApp')).settingsService;
});
vi.mock('../../../wailsjs/go/app/App', async () => (await import('./mockApp')).appService);
vi.mock('../../../wailsjs/go/spell/Service', async () => (await import('./mockApp')).spellService);
vi.mock('../../../wailsjs/go/library/Sheets', async () => (await import('./mockApp')).sheetsService);
vi.mock('../../../wailsjs/go/library/Groups', async () => (await import('./mockApp')).groupsService);
vi.mock('../../../wailsjs/go/notes/Service', async () => (await import('./mockApp')).notesService);
vi.mock('../../../wailsjs/go/guide/Service', async () => (await import('./mockApp')).guideService);
vi.mock('../../../wailsjs/go/libraries/Service', async () => {
  return (await import('./mockApp')).librariesService;
});
vi.mock('../../../wailsjs/go/history/Service', async () => {
  return (await import('./mockApp')).historyService;
});
vi.mock('../../../wailsjs/go/search/Service', async () => {
  return (await import('./mockApp')).searchService;
});
vi.mock('../../../wailsjs/go/exporter/Service', async () => {
  return (await import('./mockApp')).exporterService;
});
vi.mock('../../../wailsjs/go/importer/Service', async () => {
  return (await import('./mockApp')).importerService;
});
