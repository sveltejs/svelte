<script lang="ts">
	let value = $state('saved');
	let original = $state('original');
</script>

<input value={await value} defaultValue={original} />
<button onclick={() => (original = 'changed')}>change default</button>
