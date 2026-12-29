<script lang="ts">
	import { mount, unmount } from 'svelte';
	import Child from './Child.svelte';

	let show = $state(true);
	let mounted = $state(true);
	let items = $state(['a', 'b', 'c']);
	let text = $state('');
</script>

<button onclick={() => (show = !show)}>toggle</button>
<button onclick={() => items.reverse()}>reverse</button>
<button onclick={() => (text = 'text')}>set text</button>
<button onclick={() => (mounted = false)}>unmount</button>

<div>
	{#if show}
		<form><input name="remove" /></form>
	{/if}
</div>

<div>
	{#each items as item (item)}
		<form data-item={item}><input name="before" /></form>
	{/each}
</div>

<div><form><input name="after" /></form>{text}</div>

<form
	{@attach (form) => {
		if (!mounted) return;
		const app = mount(Child, { target: form });
		return () => unmount(app);
	}}
><input name="appendChild" /><input name="removeChild" /></form>
