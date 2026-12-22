<script lang="ts">
	import { mount } from 'svelte';
	import Toast from './Toast.svelte';
	import Closer from './Closer.svelte';

	let count = $state(0);
	let other = $state(0);
	let show = $state(false);
	let late = $state(0);
	let toast: Record<string, any>;

	const read = () => `count=${count} other=${other} show=${show} late=${late}`;

	$effect(() => {
		toast = mount(Toast, { target: document.querySelector('div')!, props: { read } });
	});
	$effect(() => {
		if (count > 0) other = 1;
	});
	$effect(() => {
		if (count > 0) show = true;
	});
	$effect(() => {
		if (count > 0) late = 1;
	});
</script>

<button onclick={() => count++}>increment</button>
<button onclick={() => (late = 2)}>late</button>
<div></div>

{#if show}
	<Closer {toast} />
{/if}
