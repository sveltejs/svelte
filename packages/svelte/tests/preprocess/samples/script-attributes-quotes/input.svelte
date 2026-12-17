<script lang="ts" generics='T extends "a" | "b"' data-remove>
	let { value }: { value: T } = $props();
</script>

<p>{value}</p>
