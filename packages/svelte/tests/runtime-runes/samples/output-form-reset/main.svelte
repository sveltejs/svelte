<script lang="ts">
	let count = $state(0);
	let other = $state(0);
</script>

<form>
	<button type="button" onclick={() => count++}>Add</button>
	<output>{count}</output>
	<output>Total: {count}</output>
	<button type="button" onclick={() => other++}>{other}</button>
</form>

<output contenteditable="true">{count}</output>
