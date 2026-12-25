// The plugin key of the essay language. createEditor.ts owns the plugin.
import { PluginKey } from '@tiptap/pm/state';
import type { EssayLang } from '../text/bidi';

export const essayLangKey = new PluginKey<EssayLang>('essayLanguage');
