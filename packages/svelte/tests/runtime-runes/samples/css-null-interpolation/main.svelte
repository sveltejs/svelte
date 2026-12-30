<script lang="ts">
	let active = $state(false);
</script>

<button onclick={() => (active = !active)}>Toggle</button>
<output class="btn{active ? '-active' : null}">ok</output>

<style>
	.btn {
		color: red;
	}

	.btn-active {
		color: blue;
	}
</style>
