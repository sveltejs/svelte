<script lang="ts">
	let show = $state(false);
	let attached = $state(false);
</script>

<button onclick={() => show = true}>Run</button>

{#if show}
	<div {@attach () => { attached = true; }}></div>
{/if}

<output>
	{#if attached}
		{await Promise.resolve('ready')}
	{:else}
		waiting
	{/if}
</output>
