<script>
	import Title from './Title.svelte';

	let props = {};
	let show = true;
	let label = 'Square';
	let bars = [10, 20];
</script>

<svg role="img" viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" viewBox="0 0 1 1"><g><title>Square</title></g></svg>
<svg role="img" title="Square" viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" viewBox="0 0 1 1"><title></title><path d="M0 0h1v1z" /></svg>
<svg role="img" viewBox="0 0 1 1"><title>   </title><path d="M0 0h1v1z" /></svg>
<svg role="img">{#each bars as height}<rect {height} />{/each}</svg>
<svg role="img">{#if show}<path d="M0 0h1v1z" />{:else}<path d="M1 1h1v1z" />{/if}</svg>
<svg role="img">{#if show}<g><title>Square</title></g>{/if}</svg>
<svg role="img">{const d = 'M0 0h1v1z'}<path {d} /></svg>
<svg role="img" aria-hidden="false"><path d="M0 0h1v1z" /></svg>
<svg role="img" aria-hidden={false}><path d="M0 0h1v1z" /></svg>

<svg viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" aria-label="Square" viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" aria-labelledby="label" viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" viewBox="0 0 1 1"><title>Square</title><path d="M0 0h1v1z" /></svg>
<svg role="img" viewBox="0 0 1 1"><title>{label}</title><path d="M0 0h1v1z" /></svg>
<svg role="img" aria-hidden="true" viewBox="0 0 1 1"><path d="M0 0h1v1z" /></svg>
<svg role="img" aria-hidden={true}><path d="M0 0h1v1z" /></svg>
<svg role="img" aria-hidden={props.hidden}><path d="M0 0h1v1z" /></svg>
<svg role="img" {...props}><path d="M0 0h1v1z" /></svg>
<svg role="img">{#if show}<title>Square</title>{/if}</svg>
<svg role="img">{#each bars as bar}<title>{bar}</title>{/each}</svg>
<svg role="img"><Title /></svg>
