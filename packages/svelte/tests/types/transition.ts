import { fade, type FadeParams, type TransitionConfig, type TransitionFn } from 'svelte/transition';

const builtin: TransitionFn<FadeParams> = fade;

const highlight: TransitionFn<{ duration: number }, HTMLElement> = (node, params, options) => ({
	duration: options.direction === 'both' ? params.duration : 0,
	tick(t, u) {
		node.style.opacity = String(t * u);
	}
});

const deferred: TransitionFn = () => (options) => ({
	duration: options?.direction === 'in' ? 100 : 200
});

const result = deferred(document.body, {}, { direction: 'both' });

if (typeof result === 'function') {
	// svelte-check accepts deferred transitions as zero-argument functions.
	const callback: () => TransitionConfig = result;
	result({ direction: 'out' });
	// @ts-expect-error a deferred transition runs in only one direction at a time
	result({ direction: 'both' });
}

// @ts-expect-error duration must be a number
highlight(document.body, { duration: 'fast' }, { direction: 'in' });
