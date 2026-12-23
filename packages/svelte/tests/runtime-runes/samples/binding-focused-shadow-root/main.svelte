<script lang="ts">
	import { mount, unmount } from 'svelte';
	import Child from './Child.svelte';
</script>

<div
	{@attach (host) => {
		const app = mount(Child, { target: host.attachShadow({ mode: 'open' }) });
		return () => unmount(app);
	}}
></div>
