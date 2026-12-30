<script>
	import { fade } from 'svelte/transition';

	let step = $state(1);
</script>

{#if step}
	{#key step}
		<dialog
			out:fade={{ duration: 100 }}
			bind:open={
				() => true,
				(value) => {
					if (!value) step = 0;
				}
			}
		>
			<form method="dialog"><button onclick={() => step++}>next</button></form>
		</dialog>
	{/key}
{/if}
<p>{step}</p>
