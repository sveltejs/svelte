<script lang="ts">
	import { mount, unmount, onMount, tick } from 'svelte';
	import Portal from './Portal.svelte';

	let { items, onready, target }: { items: string[]; onready: () => void; target: HTMLElement } =
		$props();

	onMount(() => {
		let portal: ReturnType<typeof mount>;
		tick().then(() => {
			portal = mount(Portal, {
				target,
				props: {
					get count() {
						return items.length;
					}
				}
			});
			console.log(target.textContent);
			onready();
		});
		return () => {
			unmount(portal);
			console.log('unmounted');
		};
	});
</script>
