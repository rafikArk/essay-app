import { mount } from 'svelte';
import App from './App.svelte';
import { errorText } from './lib/api';
import { loadSettings } from './lib/stores/settings';
import './lib/styles/tokens.css';
import './lib/styles/themes.css';
import './lib/styles/fonts.css';

const target = document.getElementById('app');
if (!target) {
  throw new Error('The #app element is missing from index.html.');
}

// The settings set the interface language.
loadSettings().catch((error) => console.error(errorText(error)));

export default mount(App, { target });
