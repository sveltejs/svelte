<h1 style="animation: rainbow 2s linear infinite">Hello World!</h1>
<p style="--label: 'animation: rainbow'; animation-name: other, rainbow!important"></p>
<div style:animation="1s rainbow, 2s ease linear"></div>
<aside style="--part: 0s; animation: 1s steps(2)rainbow, 2s var(--part, ease) linear spin"></aside>
<em style="animation-name: spin\2d rainbow, 'rainbow', 'linear'"></em>
<small style="--parts: spin, 2s; animation: 1s ease var(--parts) linear spin"></small>
<span style="animation: 1s ease calc(2s) linear infinite"></span>
<b style="animation: 1s steps\(2\) linear infinite, 1s \32  linear infinite"></b>
<i style="--icon: url(data:,];animation:rainbow;[); animation: rainbow.5s infinite"></i>
<u style="animation: calc(1s /* 60/s */) infinite spin, calc(2 /* count */) infinite 1s, 2s 2-1s infinite"></u>
<sub style="animation: 1s calc((2)) infinite, 2s calc(4s / (1s + 1s)) infinite"></sub>
<sup style="animation: calc((1s + 2s) / 3) infinite spin, 1s var(--curve, ease) linear infinite"></sup>
<kbd style:animation-name="linear" style:animation-timing-function="var(--curve, ease)"></kbd>
<strong style="animation-name: 'a  b', 'in  out', plain, none, 'none'"></strong>
<mark {...{ title: 'test' }} style='animation-name: "in  out";'></mark>
<svelte:element this={'section'} style="animation-name: rainbow;" />

<select {...{ title: 'pick' }} style="animation-name: rainbow;">
	<option style="animation-name: rainbow;">One</option>
</select>

<style>
	@keyframes rainbow {
		from { filter: hue-rotate(0); }
		to { filter: hue-rotate(360deg); }
	}
	@keyframes linear {
		to { opacity: 0; }
	}
	@keyframes \32 {
		to { opacity: 1; }
	}
	@keyframes infinite {
		to { opacity: 0; }
	}
	@keyframes a\000020\000020b {
		to { opacity: 1; }
	}
	@keyframes "in  out" {
		to { opacity: 0; }
	}
	@keyframes 'plain' {
		to { opacity: 1; }
	}
	@keyframes "none" {
		to { opacity: 0; }
	}
</style>
