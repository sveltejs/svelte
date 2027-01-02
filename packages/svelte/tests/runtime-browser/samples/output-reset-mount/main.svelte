<script lang="ts">
	import { onMount } from 'svelte';

	let n = $state(1);
	let out: HTMLOutputElement;

	onMount(() => {
		out.value = String(n);
		out.defaultValue = '';
		out.form?.reset();
	});
</script>

<output form="f" contenteditable bind:this={out}>{n}</output>
<form id="f">
	<button type="button" onclick={() => n++}>Add</button>
</form>
