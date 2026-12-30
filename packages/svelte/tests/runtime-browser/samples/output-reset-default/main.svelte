<script lang="ts">
	let count = $state(1);
	let output: HTMLOutputElement;

	function reset() {
		count = 0;
		output.defaultValue = String(count);
	}
</script>

<form onreset={reset}>
	<output contenteditable bind:this={output}>{count}</output>
	<button type="reset">Reset</button>
	<button type="button" onclick={() => count++}>Add</button>
</form>
