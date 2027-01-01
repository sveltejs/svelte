<script lang="ts">
	import Child from './Child.svelte';
	let props = $state<{ value?: string }>({});
</script>

<button class="set" onclick={() => (props = { value: 'parent' })}>set</button>
<Child {...props} />
