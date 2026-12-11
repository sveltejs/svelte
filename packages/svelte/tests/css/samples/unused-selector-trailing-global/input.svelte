<div class="a"><p class="x"><span class="g">hi</span></p></div>
<p class="next">next</p>
<style>
.a .x :global(.g),
.b .x :global(.g) {
	color: red;
}
.a .x:global(.g),
.b .x:global(.g) {
	color: green;
}
.a :is(.x, .b:global(.g)) {
	color: purple;
}
.next {
	color: blue;
}
</style>
