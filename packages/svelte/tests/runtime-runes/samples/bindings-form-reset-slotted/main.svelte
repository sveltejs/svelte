<script lang="ts">
	import { mount, unmount } from 'svelte';
	import Child from './Child.svelte';

	let value = $state('initial');
	let updates = $state(0);
</script>

<div
	{@attach (host) => {
		const target = host.attachShadow({ mode: 'open' });
		target.append(document.createElement('slot'));
		const app = mount(Child, { target });
		return () => unmount(app);
	}}
>
	<form>
		<input
			bind:value={
				() => value,
				(v) => {
					value = v;
					updates += 1;
				}
			}
		/>
	</form>
</div>
<output>{updates}</output>
