<script lang="ts">
	import { mount, unmount } from 'svelte';
	import Child from './Child.svelte';
</script>

<div
	{@attach (host) => {
		const target = host.attachShadow({ mode: 'open' });
		const app = mount(Child, { target });
		target.querySelector('form')?.reset();
		return () => unmount(app);
	}}
></div>
