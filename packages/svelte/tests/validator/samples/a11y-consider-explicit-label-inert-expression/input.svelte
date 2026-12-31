<script>
	const hidden = true;
	const shown = false;
	let { dynamic } = $props();
</script>

<button inert={true}></button>
<button inert={hidden}></button>
<button inert=""></button>
<button inert="false"></button>
<button aria-hidden={true}></button>
<button aria-hidden={hidden}></button>
<button aria-hidden="true"></button>
<a href="/#" inert={true}></a>
<a href="/#" aria-hidden={true}></a>

<button inert={false}></button>
<button inert={shown}></button>
<button inert={dynamic}></button>
<button inert={0}></button>
<button aria-hidden={false}></button>
<a href="/#" inert={false}></a>
<button aria-hidden></button>
<button inert="{hidden}{shown}"></button>
