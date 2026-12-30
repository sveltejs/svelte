<script lang="ts">
	import { hydratable, mount, unmount } from 'svelte';
	import Child from './Child.svelte';

	let { environment } = $props();

	function read(env: string) {
		const child = env === 'browser' ? mount(Child, { target: document.createElement('div') }) : null;
		const value = hydratable('shared', () => env);
		if (child) unmount(child);
		return [child?.value, value];
	}

	const [child, parent] = read(await Promise.resolve(environment));
</script>

<output>{child} {parent}</output>
