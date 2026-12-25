import { mount } from 'svelte';
import App from './App.svelte';
import './lib/styles/tokens.css';
import './lib/styles/themes.css';
import './lib/styles/fonts.css';

const target = document.getElementById('app');
if (!target) {
  throw new Error('The #app element is missing from index.html.');
}

export default mount(App, { target });
