<script>
	import { preventDefault, nonpassive, stopPropagation, createBubbler } from 'svelte/legacy';

	const bubble = createBubbler();
</script>

<div use:nonpassive={['touchstart', () => preventDefault(fn)]}></div>
<div use:nonpassive={['touchmove', () => preventDefault(fn)]}></div>
<div use:nonpassive={['touchstart', () => preventDefault(fn), true]}></div>
<div use:nonpassive={['touchmove', () => stopPropagation(preventDefault(fn))]}></div>
<div use:nonpassive={['touchstart', () => preventDefault(fn)]} ontouchstart={fn2}></div>
<div use:nonpassive={['touchstart', () => preventDefault(bubble('touchstart'))]}></div>
<button onclick={preventDefault(fn)}>click me</button>
