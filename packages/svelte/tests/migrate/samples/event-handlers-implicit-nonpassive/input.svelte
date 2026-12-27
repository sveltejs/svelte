<div on:touchstart|preventDefault={fn}></div>
<div on:touchmove|preventDefault={fn}></div>
<div on:touchstart|preventDefault|capture={fn}></div>
<div on:touchmove|stopPropagation|preventDefault={fn}></div>
<div on:touchstart|preventDefault={fn} on:touchstart={fn2}></div>
<div on:touchstart|preventDefault></div>
<button on:click|preventDefault={fn}>click me</button>
