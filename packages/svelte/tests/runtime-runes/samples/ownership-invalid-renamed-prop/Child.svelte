<script lang="ts">
	import GrandChild from './GrandChild.svelte';

	let { user: person, settings: config } = $props();
</script>

<button onclick={() => (person.name = 'b')}>rename</button>
<GrandChild bind:value={config} />
