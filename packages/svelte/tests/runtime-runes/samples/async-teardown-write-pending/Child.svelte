<script lang="ts">

	let { ondestroy }: { ondestroy: () => void } = $props();

	$effect(() => ondestroy);
</script>
