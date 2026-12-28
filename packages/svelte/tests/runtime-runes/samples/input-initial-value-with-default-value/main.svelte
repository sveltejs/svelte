<script lang="ts">
	let saved = $state('saved');
	let empty = $state('');
</script>

<form>
	<input value={saved} defaultValue="original" />
	<input value={empty} defaultValue="original" />
	<button type="reset">reset</button>
</form>
