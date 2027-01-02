<script>
	let { dynamic, a, b } = $props();
	const always_true = true;
	const hidden_str = 'true';
</script>

<!-- should not warn -->
<button inert={true}></button>
<button aria-hidden={true}></button>
<button inert={always_true}></button>
<button aria-hidden={'true'}></button>
<button aria-hidden={hidden_str}></button>
<button inert={1}></button>
<button inert={'false'}></button>
<button inert=""></button>
<button aria-hidden="true"></button>
<a href="/#" inert={true}></a>
<a href="/#" aria-hidden={true}></a>

<!-- should warn -->
<button inert={false}></button>
<button aria-hidden={false}></button>
<button inert={0}></button>
<button inert={''}></button>
<button inert={null}></button>
<button inert={undefined}></button>
<button aria-hidden={'false'}></button>
<button aria-hidden={1}></button>
<button inert={dynamic}></button>
<button aria-hidden={dynamic}></button>
<button inert="{a}{b}"></button>
<button aria-hidden></button>
<a href="/#" inert={false}></a>
<a href="/#" aria-hidden={false}></a>
