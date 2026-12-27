<button on:click|capture|passive={() => ''}>click me</button>
<button on:click|capture|nonpassive={() => ''}>click me</button>
<button on:click|passive|capture>click me</button>
<button on:click|nonpassive|capture={foo}>click me</button>
<button on:click|capture|trusted|passive={foo}>click me</button>
<button
	on:click|capture|passive={() => ''}
	on:click|capture={() => ''}
>click me</button>
