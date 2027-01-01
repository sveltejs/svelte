<div class="a"><p>hi</p></div>

<style>
	:GLOBAL(.foo) { color: red; }
	:ROOT { color: black; }
	:HOST(.a) { color: purple; }
	.a:HAS(> p) { color: orange; }
	:IS(.a, .b) { color: blue; }
	:WHERE(.a) { color: pink; }
	:NOT(.foo) { color: gray; }
	::VIEW-TRANSITION { color: teal; }

	:GLOBAL {
		.global-block {
			color: navy;
		}
	}
</style>
