<script lang="ts">
	let { other, open = $bindable(['a']) }: { other: number; open?: string[] } = $props();
</script>

<button onclick={() => (open = ['b'])}>{other}:{open[0]}</button>
