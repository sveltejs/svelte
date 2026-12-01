<style>
	:local(.c) .a { color: red; }
	:local(.a .b) { color: blue; }
	:local(> .a) { color: green; }
	:local(.a) :is(.b, .c) { color: grey; }
</style>
