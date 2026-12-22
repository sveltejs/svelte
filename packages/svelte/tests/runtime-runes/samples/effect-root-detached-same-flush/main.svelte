<script lang="ts">
	let a = $state(0);
	let b = $state(0);
	let count = $state(0);
	let block_gate = $state(0);

	let pre_runs = 0;
	let pre_last_b = $state(-1);
	let pre_made = 0;

	// Case 1 (#19375): nested $effect.root inside $effect.pre
	$effect.pre(() => {
		if (a >= pre_made) {
			pre_made++;
			const first = pre_made === 1;
			$effect.root(() => {
				$effect.pre(() => {
					if (first) {
						pre_last_b = b;
						pre_runs++;
					}
				});
			});
		}
	});

	// Case 2 (#19375 comment): nested $effect.root inside template effect
	let started = false;
	const template_log: number[] = [];
	let template_seen = $state('');
	const store = {
		get count() {
			if (!started) {
				started = true;
				$effect.root(() => {
					$effect(() => {
						template_log.push(count);
						template_seen = template_log.join(',');
					});
				});
			}
			return count;
		}
	};

	// Case 3 (#19251): nested $effect.root inside block effect
	let block_started = false;
	const block_log: number[] = [];
	let block_seen = $state('');
	function check_block() {
		if (!block_started) {
			block_started = true;
			$effect.root(() => {
				$effect.pre(() => {
					block_log.push(b);
					block_seen = block_log.join(',');
				});
			});
		}
		return block_gate >= 0;
	}
</script>

<button
	id="both"
	onclick={() => {
		a++;
		b++;
		block_gate++;
	}}>both</button
>
<button id="b" onclick={() => b++}>b</button>
<button id="count" onclick={() => count++}>count</button>

<output>
	<p id="pre">{pre_runs}/{pre_last_b}</p>
	<p id="tpl">{store.count}:{template_seen}</p>
	{#if check_block()}
		<p id="blk">{block_gate}:{block_seen}</p>
	{/if}
</output>
