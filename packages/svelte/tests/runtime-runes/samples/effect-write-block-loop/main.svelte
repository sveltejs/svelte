<script lang="ts">
	import { untrack } from 'svelte';
	import Bump from './Bump.svelte';

	let go = $state(false);
	let count = $state(0);

	function bump() {
		untrack(() => {
			if (go) count += 1;
		});
	}
</script>

<button onclick={() => (go = true)}>go</button>

<output>
	<svelte:boundary onerror={(e) => console.log((e as Error).message.split('\n')[0])}>
		{#if go}<Bump {count} {bump} />{/if}

		{#key count}
			<Bump count={Number(go)} {bump} />
		{/key}

		{#snippet failed()}failed{/snippet}
	</svelte:boundary>
</output>
