<div class="a"><p>hi</p></div>

<style>
	:GLOBAL(.foo) { color: red; }
	:IS(.a, .b) { color: blue; }
	:WHERE(.a, .b) { color: green; }
	:NOT(.b) { color: yellow; }
	:ROOT { color: black; }
	:HOST(.a) { color: purple; }
	.a:HAS(> p) { color: orange; }
	:ROOT.y:HAS(.a) { color: pink; }
	.a { :GLOBAL(.b) { color: cyan; } }
	:GLOBAL { .bar { color: white; } }
</style>
