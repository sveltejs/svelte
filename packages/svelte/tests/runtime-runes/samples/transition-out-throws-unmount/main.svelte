<script lang="ts">
	import { mount, unmount } from 'svelte';
	import Throw from './Throw.svelte';
	import Ok from './Ok.svelte';
	import Mixed from './Mixed.svelte';

	let host: HTMLDivElement;
	let result = $state('');

	async function run(component: typeof Throw | typeof Ok | typeof Mixed, label: string) {
		const app = mount(component, { target: host });

		try {
			await unmount(app, { outro: true });
			result = label + ' resolved ' + host.innerHTML;
		} catch (e) {
			result = label + ' rejected: ' + (e as Error).message + ' ' + host.innerHTML;
		}
	}
</script>

<button onclick={() => run(Throw, 'throw')}>throw</button>
<button onclick={() => run(Ok, 'ok')}>ok</button>
<button onclick={() => run(Mixed, 'mixed')}>mixed</button>
<div bind:this={host}></div>
<output>{result}</output>
