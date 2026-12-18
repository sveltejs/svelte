<script lang="ts">
	import { fork } from 'svelte';

	let open = $state(true);
	let preview = $state(false);
	let pending: ReturnType<typeof fork>;
</script>

<svelte:head>
	{#if preview || open}<title>Details</title>{/if}
</svelte:head>

<button onclick={() => (pending = fork(() => { preview = true; }))}>Preload</button>
<button onclick={() => (open = false)}>Close</button>
<button onclick={() => pending.commit()}>Commit</button>
<button onclick={() => (preview = false)}>Reset</button>
