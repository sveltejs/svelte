<script lang="ts">
	import { fade } from 'svelte/transition';

	let visible = $state(true);
	let frames = $state<ComputedKeyframe[]>([]);

	function inspect(node: HTMLElement) {
		const [animation] = node.getAnimations();
		frames = (animation.effect as KeyframeEffect).getKeyframes();
	}
</script>

<button onclick={() => (visible = false)} disabled={!visible}>Remove</button>

{#if visible}
	<p out:fade={{ duration: 0 }} onoutroend={(event) => inspect(event.currentTarget)}>Hello</p>
{/if}

{#if frames.length}
	<output>Outro keyframes: {frames.length}</output>
	<pre>{JSON.stringify(frames, null, 2)}</pre>
{/if}
