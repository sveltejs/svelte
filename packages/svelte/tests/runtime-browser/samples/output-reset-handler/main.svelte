<script lang="ts">
	import { onMount } from 'svelte';

	let n = $state(1);
	let out: HTMLOutputElement;

	onMount(() => {
		out.value = String(n);
	});
</script>

<form onreset={() => (n = 0)}>
	<output contenteditable bind:this={out}>{n}</output>
	<button type="reset">Reset</button>
	<button type="button" onclick={() => n++}>Add</button>
</form>
