<script lang="ts">
	let amount = $state('1');
</script>

<output contenteditable oninput={(e) => (amount = e.currentTarget.textContent.toUpperCase())}>{amount}</output>
<button onclick={() => (amount = '0')}>Clear</button>
