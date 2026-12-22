import { mount } from 'svelte';
import { writable } from 'svelte/store';

// @ts-expect-error svelte-strict requires a real component or a declaration for it
import Missing from './doesntexist.svelte';

writable($state(1));
mount(Missing, { target: document.body });
