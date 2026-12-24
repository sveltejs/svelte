<script>
	import Title from './Title.svelte';

	let props = {};
	let show = true;
</script>

<svg role="img" viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" viewBox="0 0 1 1"><g><title>Square</title></g></svg>

<svg viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" aria-label="Square" viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" aria-labelledby="label" viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" title="Square" viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" viewBox="0 0 1 1"><title>Square</title><path d="M0 0h1v1z" /></svg>
<svg role="img" aria-hidden="true" viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" {...props}><path d="M0 0h1v1z" /></svg>
<svg role="img">{#if show}<title>Square</title>{/if}</svg>
<svg role="img"><Title /></svg>
