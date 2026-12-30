<svelte:options runes />

<script lang="ts">
	import { writable } from 'svelte/store';
	import Editor from './Editor.svelte';
	import List from './List.svelte';

	const settings = writable({ enabled: true, dark: false, index: 0, ids: [1] });
	const row = { id: 1, name: 'saved' };
	const items = [row];
</script>

<button onclick={() => ($settings.dark = !$settings.dark)}>toggle theme</button>
<Editor row={$settings.enabled ? row : null} />
<List selected={items[$settings.index]} {items} settings={$settings} />
