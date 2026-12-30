<script lang="ts">
	import { mount, unmount } from 'svelte';
	import Other from './Other.svelte';

	let value = $state('initial');
	let host: HTMLElement;
	let other: Record<string, any>;
</script>

<div bind:this={host}></div>

<form
	{@attach (form) => {
		const target = host.attachShadow({ mode: 'open' });
		target.append(form);
		other = mount(Other, { target });
	}}
>
	<input defaultValue="initial" bind:value />
</form>

<button onclick={() => unmount(other)}>unmount</button>
<output>{value}</output>
