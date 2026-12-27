// The item of the link bar under the pointer or the focus (002 D105). The outline highlights it.
import { writable } from 'svelte/store';

export const linkHover = writable<string | null>(null);
