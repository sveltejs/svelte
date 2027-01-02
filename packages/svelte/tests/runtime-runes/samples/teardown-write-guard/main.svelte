<script lang="ts">
	let visible = $state(true);
	let count = $state(0);
	let object = $state<{ message: string } | null>({ message: 'hello' });

	function hide() {
		visible = false;
		count += 1;
	}
</script>

<button onclick={hide}>hide</button>

<output>
	{#if visible}
		<i {@attach () => () => (object = null)}></i>
	{/if}

	{#if object}
		<p>{object.message} {count}</p>
	{/if}
</output>
