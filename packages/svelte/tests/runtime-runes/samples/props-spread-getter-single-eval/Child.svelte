<script lang="ts">
	let { count = $bindable(0) }: { count?: number } = $props();
</script>

<span>{count}</span>
<button onclick={() => count++}>inc</button>
