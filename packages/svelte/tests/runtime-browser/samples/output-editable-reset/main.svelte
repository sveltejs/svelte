<script lang="ts">
	let count = $state(1);
</script>

<output form="test">{count}</output>
<form id="test">
	<input type="hidden" name="elements" />
	<input type="hidden" name="addEventListener" />
	<button type="reset">Reset</button>
	<button type="button" onclick={() => count++}>Add</button>
</form>
