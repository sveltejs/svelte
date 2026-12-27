<script>
  import LabelComponent from './label.svelte'
</script>

<label>A</label>
<label for="id">B</label>

<label>C <input type="text" /></label>
<label>D <button>D</button></label>
<label>E <span></span></label>
<label>F {#if true}<input type="text" />{/if}</label>
<LabelComponent>G <input type="text" /></LabelComponent>
<label {...forMightBeInHere}>E <span></span></label>
<label>H <input type="hidden" /></label>
<label>I <span><input type="HiDdEn" /></span></label>
<label>J <input type="hidden" /><input /></label>
<label>K <input type={type} /></label>
<label>L <input type="hidden" {...attrs} /></label>
<label>M <input hidden /></label>