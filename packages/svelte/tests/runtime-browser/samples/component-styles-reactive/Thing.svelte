<script lang="ts">
	let { disabled, class: name }: { disabled?: boolean; class: string } = $props();
</script>

<span>{name}</span><strong>{disabled ?? false}</strong>
