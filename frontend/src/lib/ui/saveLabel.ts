// The save state in the status bar (005 FR-027, data-model.md "SaveLabel").
import type { IconName } from '../components/icons/UiIcon.svelte';
import type { MessageKey } from '../i18n';
import type { SaveState } from '../stores/saver';

interface SaveLabel {
  key: MessageKey;
  icon?: IconName;
}

const labels: Record<SaveState['status'], SaveLabel> = {
  idle: { key: 'status.saved', icon: 'check' },
  pending: { key: 'status.saving', icon: undefined },
  saving: { key: 'status.saving', icon: undefined },
  error: { key: 'status.notSaved', icon: 'error' },
};

export const saveLabel = (status: SaveState['status']): SaveLabel => labels[status];
