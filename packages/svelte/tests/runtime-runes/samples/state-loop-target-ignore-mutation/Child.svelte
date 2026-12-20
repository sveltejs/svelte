<script lang="ts">
	let { obj } = $props();

	function change() {
		// svelte-ignore ownership_invalid_mutation
		for (obj.a of [2]);
	}
</script>

<button onclick={change}>{obj.a}</button>
