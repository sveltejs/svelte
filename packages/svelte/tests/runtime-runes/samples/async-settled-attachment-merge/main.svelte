<script lang="ts">
	let step = $state(0);
	let attached = $state(false);
</script>

<button onclick={() => step++}>Run</button>

{#if step === 1}
	{await new Promise(() => {})}
{:else if step === 2}
	<div {@attach () => { attached = true; }}></div>
{/if}

<output>
	{#if attached}
		{await Promise.resolve('ready')}
	{:else}
		waiting
	{/if}
</output>
