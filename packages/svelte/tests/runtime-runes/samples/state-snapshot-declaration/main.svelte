<script lang="ts">
	const state = $state({ count: 0 });
	const copy = $state.snapshot(state);
	state.count++;
</script>

<output>{copy.count} / {state.count}</output>
