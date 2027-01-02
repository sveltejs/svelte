<script lang="ts">
	import Child from './Child.svelte';

	let props = $state<{ other: number; open?: string[] }>({ other: 0 });
</script>

<Child {...props} />
<button onclick={() => (props = { other: 1 })}>replace</button>
<button onclick={() => (props = { other: 2, open: ['c'] })}>supply</button>
