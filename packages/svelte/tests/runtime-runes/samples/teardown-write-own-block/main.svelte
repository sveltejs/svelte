<script lang="ts">
	import Child from './Child.svelte';

	const store = $state<{ title: string | null }>({ title: 'initial' });
</script>

<button onclick={() => (store.title = 'other')}>change</button>

<output>
	{#key store.title}
		<Child {store} />
	{/key}
</output>
