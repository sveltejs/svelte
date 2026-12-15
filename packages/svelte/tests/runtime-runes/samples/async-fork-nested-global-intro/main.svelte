<script lang="ts">
	import { fork } from 'svelte';

	let outer = $state(false);
	let inner = $state(false);
	let f: ReturnType<typeof fork>;

	function instant() {
		return { duration: 0 };
	}
</script>

<button onclick={() => (f = fork(() => { outer = true; inner = true; }))}>fork</button>
<button onclick={() => (outer = true)}>reveal outer</button>
<button onclick={() => f.commit()}>commit</button>

<output>
	{#if outer}
		<section>
			{#if inner}
				<p in:instant|global onintrostart={() => console.log('introstart')}>inner</p>
			{/if}
		</section>
	{/if}
</output>
