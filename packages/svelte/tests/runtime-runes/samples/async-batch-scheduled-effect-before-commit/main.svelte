<script lang="ts">
	import Child from './Child.svelte';

	let shown = $state(false);
	let other = $state(0);
	let effect_ran = $state(false);

	async function run() {
		shown = true;
		await Promise.resolve();
		await Promise.resolve();
		other++;
	}
</script>

<button onclick={run}>run</button>

<output>{other}:{effect_ran}</output>

{#if shown}
	<Child on_effect={() => (effect_ran = true)} />
{/if}
