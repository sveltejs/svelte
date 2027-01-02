<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { Tween } from 'svelte/motion';
	import Child from './Child.svelte';

	let x = $state(0);
	let y = $state<number | undefined>(0);
	let height = $state(600);
	let mounted = $state(0);
	let attached = $state(false);
	const tween = new Tween(0, { duration: 200 });
	let item = $state<{ y: number } | undefined>({ y: 0 });

	const wait = (ms: number) => new Promise((fulfil) => setTimeout(fulfil, ms));
	const style = (css: string) => (document.documentElement.style.cssText = css);

	const actions = {
		async consecutive() {
			for (let i = 0; i < 5; i += 1) {
				x += 10;
				await new Promise(requestAnimationFrame);
			}
		},
		async animate() {
			await tween.set(100, { duration: 0 });
			tween.target = 500;
		},
		corner: () => ((x = 100), (y = -100)),
		async clear() {
			y = undefined;
			await tick();
			scrollBy(50, 0);
		},
		async bottom() {
			y = document.documentElement.scrollHeight - innerHeight;
			await tick();
			y += 500;
		},
		async follow() {
			for (let i = 0; i < 3; i += 1) {
				height += 100;
				await tick();
				y = document.documentElement.scrollHeight;
				await wait(30);
			}
		},
		invalid: () => (y = NaN),
		async interrupt() {
			x = -50;
			await wait(50);
			scrollTo({ top: 1000, behavior: 'smooth' });
			x = 0;
			await wait(80);
			x = 300;
		},
		retry: () => (x = 300),
		respond() {
			addEventListener('scroll', () => (y = 1100), { once: true });
			scrollTo(0, 1000);
		},
		async scroll() {
			scrollTo(0, 300);
			await new Promise((fulfil) => addEventListener('scroll', fulfil, { once: true }));
			mounted = 1;
			await new Promise(requestAnimationFrame);
			y = 310;
		},
		async top_and_mount() {
			// The window is already at the top, so this won't fire a scroll event
			y = -200;
			await tick();
			mounted = 2;
		},
		async write_then_mount() {
			x = y = -200;
			await tick();
			attached = true;
		},
		snap() {
			document.body.style.margin = '0';
			style('scroll-snap-type: y mandatory');
			y = 1800;
		},
		async smooth() {
			style('scroll-behavior: smooth');
			x = 1000;
			await wait(150);
			y = 700;
		},
		async smooth_twice() {
			style('scroll-behavior: smooth');
			y = 100;
			await wait(30);
			y = 500;
		},
		remove: () => scrollTo(0, 700)
	};

	onMount(() => void setTimeout(() => (y = 5)));

	$effect(() => {
		if (mounted > 1) y = 500;
	});
</script>

{#if item}
	<Child get={() => item!.y} set={(y: number) => (item = y === 700 ? undefined : { y })} />
{/if}

<Child get={() => tween.current} set={(y: number) => tween.set(y, { duration: 0 })} />
<svelte:window bind:scrollX={x} bind:scrollY={y} />

{#each { length: mounted }}
	<Child get={() => y} set={(value: number) => (y = value)} />
{/each}

{#if attached}
	<div {@attach () => void (y = 500)}></div>
	<Child get={() => 0} set={(y: number) => y || (x = 100)} />
{/if}

<div style="position: fixed">
	<output>{x} {y}</output>
	{#each Object.entries(actions) as [name, action]}
		<button onclick={action}>{name}</button>
	{/each}
</div>

{#each { length: 6 }}
	<div style="width: 300vw; height: {height}px; scroll-snap-align: start; scroll-snap-stop: always"></div>
{/each}
