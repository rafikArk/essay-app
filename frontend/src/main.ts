import { mount } from 'svelte';
import App from './App.svelte';
import './lib/styles/tokens.css';
import './lib/styles/themes.css';
import './lib/styles/fonts.css';

const target = document.getElementById('app');
if (!target) {
  throw new Error('The #app element is missing from index.html.');
}

// The component gallery (005 research R19). Vite removes this branch from a release build,
// so keep both conditions inside the `if`.
if (
  import.meta.env.VITE_ESSAY_GALLERY === '1' ||
  (import.meta.env.DEV && new URLSearchParams(location.search).has('gallery'))
) {
  void import('./gallery/Gallery.svelte').then(({ default: Gallery }) =>
    mount(Gallery, { target }),
  );
} else {
  mount(App, { target });
}
