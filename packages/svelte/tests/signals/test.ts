import { describe, assert, it } from 'vitest';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { flushSync, fork, tick } from '../../src/index-client';
import * as $ from '../../src/internal/client/runtime';
import { push, pop } from '../../src/internal/client/context';
import {
	block,
	branch,
	effect,
	effect_root,
	render_effect,
	user_effect,
	user_pre_effect
} from '../../src/internal/client/reactivity/effects';
import {
	internal_set,
	source,
	state,
	set,
	update,
	update_pre
} from '../../src/internal/client/reactivity/sources';
import type { Derived, Effect, Source, Value } from '../../src/internal/client/types';
import { proxy } from '../../src/internal/client/proxy';
import { derived, user_derived } from '../../src/internal/client/reactivity/deriveds';
import { capture, unset_context } from '../../src/internal/client/reactivity/async';
import {
	Batch,
	eager,
	source_stacks,
	view_cache
} from '../../src/internal/client/reactivity/batch';
import { snapshot } from '../../src/internal/shared/clone.js';
import { SvelteSet } from '../../src/reactivity/set';
import { CONNECTED, DESTROYED, DIRTY, MAYBE_DIRTY } from '../../src/internal/client/constants';
import { noop } from 'svelte/internal/client';
import { disable_async_mode_flag, enable_async_mode_flag } from '../../src/internal/flags';

/**
 * @param runes runes mode
 * @param fn A function that returns a function because we first need to set up all the signals
 * 			 and then execute the test in order to simulate a real component
 */
function run_test(runes: boolean, fn: (runes: boolean) => () => void) {
	return () => {
		// Create a component context to test runes vs legacy mode
		push({}, runes);
		// Create a render context so that effect validations etc don't fail
		let execute: any;
		const destroy = effect_root(() => {
			execute = fn(runes);
		});
		pop();
		execute();
		destroy();
	};
}

function test(text: string, fn: (runes: boolean) => any, timeout?: number) {
	it(`${text} (legacy mode)`, run_test(false, fn), timeout);
	it(`${text} (runes mode)`, run_test(true, fn), timeout);
}

test.only = (text: string, fn: (runes: boolean) => any) => {
	it.only(`${text} (legacy mode)`, run_test(false, fn));
	it.only(`${text} (runes mode)`, run_test(true, fn));
};

test.skip = (text: string, fn: (runes: boolean) => any) => {
	it.skip(`${text} (legacy mode)`, run_test(false, fn));
	it.skip(`${text} (runes mode)`, run_test(true, fn));
};

/** Each layer shares its predecessor through a diamond, with only three new bodies. */
function create_diamond_chain(input: Value<number>, depth: number) {
	const values: Derived<number>[] = [];
	const runs: number[] = [];

	function create(fn: () => number) {
		const index = values.length;
		runs.push(0);
		const value = derived(() => {
			runs[index]++;
			return fn();
		});
		values.push(value);
		return value;
	}

	let value = create(() => $.get(input));
	for (let i = 0; i < depth; i++) {
		const previous = value;
		const left = create(() => $.get(previous));
		const right = create(() => $.get(previous));
		value = create(() => ($.get(left) + $.get(right)) / 2);
	}

	// One input edge, then two branches and two edges into their join per layer.
	return { value, values, runs, edges: 1 + 4 * depth };
}

/** Count actual dependency-version comparisons, not elapsed time or derived executions. */
function count_dependency_checks(values: Derived<number>[], oncheck?: () => void) {
	const checks = { count: 0 };
	for (const value of values) {
		const dv = value.dv!;
		for (let i = 0; i < dv.length; i++) {
			let version = dv[i];
			Object.defineProperty(dv, i, {
				configurable: true,
				get() {
					checks.count++;
					oncheck?.();
					return version;
				},
				set(value) {
					version = value;
				}
			});
		}
	}
	return checks;
}

describe('signals', () => {
	for (const [async, render] of [
		[false, false],
		[true, false],
		[true, true]
	]) {
		test(`flushing writing ${render ? 'render' : 'user'} effects does linear work (async: ${async})`, () => {
			if (async) enable_async_mode_flag();
			const count = 100;
			const trigger = state(0);
			const create = render ? render_effect : effect;
			const values = Array.from({ length: count }, () => state(0));
			let visited = 0;

			for (const [i, value] of values.entries()) {
				create(() => {
					if ($.get(trigger) === 0) return;
					set(value, 1);
					if (i === 0) {
						// Count visits to batch writes, rather than asserting wall-clock timings.
						const writes = Batch.ensure().current;
						const iterate = writes[Symbol.iterator].bind(writes);
						Object.defineProperty(writes, Symbol.iterator, {
							value: function* () {
								for (const entry of iterate()) {
									visited++;
									yield entry;
								}
							}
						});
					}
				});
			}

			return () => {
				try {
					flushSync();
					flushSync(() => set(trigger, 1));
					assert.deepEqual(
						values.map((value) => $.get(value)),
						Array(count).fill(1)
					);
					assert.isAtMost(visited, count * 4);
				} finally {
					if (async) disable_async_mode_flag();
				}
			};
		});
	}

	test('eager block teardowns retain the last write of an earlier effect', () => {
		const trigger = state(0);
		const earlier = state(0);
		const show = state(true);
		const log: string[] = [];

		block(() => {
			$.get(show);
			return () => log.push(`${$.get(earlier)}:${$.get(show)}`);
		});

		effect(() => {
			if ($.get(trigger) === 1) {
				set(earlier, 1);
				set(earlier, 2);
			}
		});

		effect(() => {
			if ($.get(trigger) === 1) set(show, false);
		});

		return () => {
			flushSync();
			flushSync(() => set(trigger, 1));
			assert.deepEqual(log, ['2:true']);
		};
	});

	for (const changes of [false, true]) {
		for (const reread of ['none', 'tracked', 'untracked']) {
			it(`batch view records ${changes ? 'changed' : 'equal'} derived reads before invalidation (${reread} reread)`, () => {
				enable_async_mode_flag();
				try {
					const input = source(0);
					const value = derived(() => (changes ? $.get(input) : Number($.get(input) >= 0)));
					const f = fork(() => {
						let reader: Effect;
						const destroy = effect_root(() => {
							reader = render_effect(() => {
								$.get(input);
								$.get(value);
								$.untrack(() => set(input, 1));
								if (reread === 'tracked') $.get(value);
								if (reread === 'untracked') $.untrack(() => $.get(value));
							});
						});
						try {
							// Sources use the final version, even if the write followed the read.
							assert.equal(reader!.dv![0], $.version_of(input));
							// Eviction alone doesn't make the read stale, but a new output version does.
							// A later read must not replace the version the tracked read actually saw.
							assert.equal($.is_current(reader!.deps, reader!.dv!), !changes);
							assert.equal(reader!.dv![1] === -1, changes && reread === 'tracked');
						} finally {
							destroy();
						}
					});
					f.discard();
				} finally {
					disable_async_mode_flag();
				}
			});
		}
	}

	it('a nested read restores both reused and new dependencies of the outer run', () => {
		enable_async_mode_flag();
		try {
			const input = source(0);
			const first = derived(() => $.get(input));
			const second = derived(() => $.get(input) + 1);
			const nested = derived(() => {
				$.get(second);
				$.get(first);
				throw new Error('nested');
			});
			const kick = source(false);

			const f = fork(() => {
				let reader: Effect;
				const destroy = effect_root(() => {
					reader = render_effect(() => {
						$.get(first);
						if ($.get(kick)) {
							$.get(second);
							assert.throws(() => $.get(nested), 'nested');
							$.untrack(() => set(first, 42));
							$.get(second);
							$.get(first);
						}
					});
				});
				try {
					set(kick, true);
					$.update_effect(reader!);
					// Only `first` was read at two different versions. `nested` was
					// invalidated, but we never read its new value.
					assert.deepEqual(reader!.deps, [first, kick, second, nested]);
					assert.deepEqual(reader!.dv, [-1, $.version_of(kick), second.wv, nested.wv]);
					for (const dep of reader!.deps!) assert.equal(dep.rv, 0);
				} finally {
					destroy();
				}
			});
			f.discard();
		} finally {
			disable_async_mode_flag();
		}
	});

	for (const connected of [false, true]) {
		for (const reread of [false, true]) {
			it(`batch view rechecks a ${connected ? 'connected' : 'disconnected'} derived after a write during evaluation (${reread ? 'reread' : 'single read'})`, () => {
				enable_async_mode_flag();
				try {
					const input = source(0);
					const inner = derived(() => $.get(input));
					let runs = 0;
					const outer = derived(() => {
						runs++;
						const a = $.get(inner);
						if (runs === 1) $.untrack(() => set(input, 1));
						return reread ? a + $.get(inner) : a;
					});
					const f = fork(() => {
						function check() {
							assert.equal($.get(outer), reread ? 1 : 0);
							// The write happened before `outer` could be added to the view cache.
							assert.equal($.get(outer), reread ? 2 : 1);
							assert.equal(runs, 2);
						}

						if (connected) {
							const destroy = effect_root(() => {
								render_effect(check);
							});
							destroy();
						} else {
							check();
						}
					});
					f.discard();
				} finally {
					disable_async_mode_flag();
				}
			});
		}
	}

	it('invalidates batch view entries after their derived disconnects', () => {
		enable_async_mode_flag();
		try {
			const input = source(0);
			const value = derived(() => $.get(input) + 1);
			const f = fork(() => {
				const destroy = effect_root(() => {
					render_effect(() => {
						$.get(value);
					});
				});
				assert.equal($.get(value), 1);
				destroy();
				assert.equal(input.reactions, null);

				// The old cache entry relied on subscriptions. Subsequent reads must not.
				assert.equal($.get(value), 1);
				set(input, 1);
				assert.equal($.get(value), 2);
				set(input, 2);
				assert.equal($.get(value), 3);

				set(value, 10);
				assert.equal($.get(value), 10);
				set(input, 3);
				assert.equal($.get(value), 4);
			});
			f.discard();
		} finally {
			disable_async_mode_flag();
		}
	});

	test('nested commit retains latest block dependencies', () => {
		const trigger = state(0);
		const mode = state(0);
		const a = state(0);
		const b = state(0);
		const log: number[] = [];

		block(() => {
			$.get(trigger);
			log.push($.get(mode) === 2 ? $.get(b) : $.get(a));
		});

		effect(() => {
			if ($.get(trigger) === 1) flushSync(() => set(mode, 2));
		});

		return () => {
			flushSync();
			flushSync(() => set(trigger, 1));
			flushSync(() => set(b, 1));
			assert.equal(log.at(-1), 1);
		};
	});

	for (const render of [false, true]) {
		test(`${render ? 'render' : 'user'} effects scheduled during traversal retain tree order`, () => {
			if (render) enable_async_mode_flag();
			const create = render ? render_effect : effect;
			const value = state(0);
			const item = source(0);
			const log: string[] = [];
			let first = true;

			// Model an each block updating the source of an existing item.
			block(() => {
				internal_set(item, $.get(value));
				if (first) {
					first = false;
					branch(() => {
						create(() => {
							log.push(`child:${$.get(item)}`);
						});
					});
				}
			});

			create(() => {
				log.push(`sibling:${$.get(value)}`);
			});

			return () => {
				try {
					flushSync();
					assert.deepEqual(log, ['child:0', 'sibling:0']);
					log.length = 0;
					flushSync(() => set(value, 1));
					assert.deepEqual(log, ['child:1', 'sibling:1']);
				} finally {
					if (render) disable_async_mode_flag();
				}
			};
		});
	}

	test('effect with state and derived in it', () => {
		const log: string[] = [];

		let count = state(0);
		let double = derived(() => $.get(count) * 2);
		effect(() => {
			log.push(`${$.get(count)}:${$.get(double)}`);
		});

		return () => {
			flushSync(() => set(count, 1));
			flushSync(() => set(count, 2));

			assert.deepEqual(log, ['0:0', '1:2', '2:4']);
		};
	});

	test('multiple effects with state and derived in it #1', () => {
		const log: string[] = [];

		let count = state(0);
		let double = derived(() => $.get(count) * 2);

		effect(() => {
			log.push(`A:${$.get(count)}:${$.get(double)}`);
		});
		effect(() => {
			log.push(`B:${$.get(double)}`);
		});

		return () => {
			flushSync(() => set(count, 1));
			flushSync(() => set(count, 2));

			assert.deepEqual(log, ['A:0:0', 'B:0', 'A:1:2', 'B:2', 'A:2:4', 'B:4']);
		};
	});

	test('multiple effects with state and derived in it #2', () => {
		const log: string[] = [];

		let count = state(0);
		let double = derived(() => $.get(count) * 2);

		effect(() => {
			log.push(`A:${$.get(double)}`);
		});
		effect(() => {
			log.push(`B:${$.get(count)}:${$.get(double)}`);
		});

		return () => {
			flushSync(() => set(count, 1));
			flushSync(() => set(count, 2));

			assert.deepEqual(log, ['A:0', 'B:0:0', 'A:2', 'B:1:2', 'A:4', 'B:2:4']);
		};
	});

	test('unowned deriveds are not added as reactions but trigger effects', () => {
		var obj = state<any>(undefined);

		class C1 {
			#v = state(0);
			get v() {
				return $.get(this.#v);
			}
			set v(v: number) {
				set(this.#v, v);
			}
		}

		return () => {
			let d = derived(() => $.get(obj)?.v || '-');

			const log: number[] = [];
			assert.equal($.get(d), '-');

			let destroy = effect_root(() => {
				render_effect(() => {
					log.push($.get(d));
				});
			});

			set(obj, new C1());
			flushSync();
			assert.equal($.get(d), '-');
			$.get(obj).v = 1;
			flushSync();
			assert.equal($.get(d), 1);
			assert.deepEqual(log, ['-', 1]);
			destroy();
			// ensure we're not leaking reactions
			assert.equal(obj.reactions, null);
			assert.equal(d.reactions, null);
		};
	});

	test('unowned deriveds track missing property checks on proxies', () => {
		const value = proxy<Record<string, boolean>>({});

		return () => {
			const has_x = derived(() => 'x' in value);
			const owns_y = derived(() => Object.hasOwn(value, 'y'));

			assert.isFalse($.get(has_x));
			assert.isFalse($.get(owns_y));

			value.x = true;
			value.y = true;

			assert.isTrue($.get(has_x));
			assert.isTrue($.get(owns_y));

			delete value.x;
			delete value.y;

			assert.isFalse($.get(has_x));
			assert.isFalse($.get(owns_y));
		};
	});

	test('unowned deriveds track missing array indexes', () => {
		const value = proxy<boolean[]>([]);

		return () => {
			const has_first = derived(() => 0 in value);

			assert.isFalse($.get(has_first));

			value.push(true);
			assert.isTrue($.get(has_first));

			value.length = 0;
			assert.isFalse($.get(has_first));
		};
	});

	test('derived from state', () => {
		const log: number[] = [];

		let count = state(0);
		let double = derived(() => $.get(count) * 2);

		effect(() => {
			log.push($.get(double));
		});

		return () => {
			flushSync(() => set(count, 1));
			flushSync(() => set(count, 2));

			assert.deepEqual(log, [0, 2, 4]);
		};
	});

	test('derived from derived', () => {
		const log: number[] = [];

		let count = state(0);
		let double = derived(() => $.get(count) * 2);
		let quadruple = derived(() => $.get(double) * 2);

		effect(() => {
			log.push($.get(quadruple));
		});

		return () => {
			flushSync(() => set(count, 1));
			flushSync(() => set(count, 2));

			assert.deepEqual(log, [0, 4, 8]);
		};
	});

	test('state reset', () => {
		const log: number[] = [];

		let count = state(0);
		let double = derived(() => $.get(count) * 2);

		effect(() => {
			log.push($.get(double));
		});

		return () => {
			flushSync();
			log.length = 0;

			set(count, 1);
			set(count, 0);

			flushSync();

			assert.deepEqual(log, []);

			set(count, 1);
			$.get(double);
			set(count, 0);

			flushSync();

			// TODO: in an ideal world, the effect wouldn't fire here
			assert.deepEqual(log, [0]);
		};
	});

	test('https://perf.js.hyoo.ru/#!bench=9h2as6_u0mfnn', () => {
		let res: number[] = [];

		const numbers = Array.from({ length: 2 }, (_, i) => i);
		const fib = (n: number): number => (n < 2 ? 1 : fib(n - 1) + fib(n - 2));
		const hard = (n: number, l: string) => n + fib(16);

		const A = state(0);
		const B = state(0);
		const C = derived(() => ($.get(A) % 2) + ($.get(B) % 2));
		const D = derived(() => numbers.map((i) => i + ($.get(A) % 2) - ($.get(B) % 2)));
		const E = derived(() => hard($.get(C) + $.get(A) + $.get(D)[0]!, 'E'));
		const F = derived(() => hard($.get(D)[0]! && $.get(B), 'F'));
		const G = derived(() => $.get(C) + ($.get(C) || $.get(E) % 2) + $.get(D)[0]! + $.get(F));
		effect(() => {
			res.push(hard($.get(G), 'H'));
		});
		effect(() => {
			res.push($.get(G));
		});
		effect(() => {
			res.push(hard($.get(F), 'J'));
		});

		return () => {
			flushSync();

			let i = 2;
			while (--i) {
				res.length = 0;
				set(B, 1);
				set(A, 1 + i * 2);
				flushSync();

				set(A, 2 + i * 2);
				set(B, 2);
				flushSync();

				assert.equal(res.length, 4);
				assert.deepEqual(res, [3198, 1601, 3195, 1598]);
			}
		};
	});

	test('https://perf.js.hyoo.ru/#!bench=9h2as6_u0mfnn #2', () => {
		let res: number[] = [];

		const numbers = Array.from({ length: 2 }, (_, i) => i);
		const fib = (n: number): number => (n < 2 ? 1 : fib(n - 1) + fib(n - 2));
		const hard = (n: number, l: string) => n + fib(16);

		const A = state(0);
		const B = state(0);

		return () => {
			const C = derived(() => ($.get(A) % 2) + ($.get(B) % 2));
			const D = derived(() => numbers.map((i) => i + ($.get(A) % 2) - ($.get(B) % 2)));
			const E = derived(() => hard($.get(C) + $.get(A) + $.get(D)[0]!, 'E'));
			const F = derived(() => hard($.get(D)[0]! && $.get(B), 'F'));
			const G = derived(() => $.get(C) + ($.get(C) || $.get(E) % 2) + $.get(D)[0]! + $.get(F));

			const destroy = effect_root(() => {
				effect(() => {
					res.push(hard($.get(G), 'H'));
				});
				effect(() => {
					res.push($.get(G));
				});
				effect(() => {
					res.push(hard($.get(F), 'J'));
				});
			});

			flushSync();

			let i = 2;
			while (--i) {
				res.length = 0;
				set(B, 1);
				set(A, 1 + i * 2);
				flushSync();

				set(A, 2 + i * 2);
				set(B, 2);
				flushSync();

				assert.equal(res.length, 4);
				assert.deepEqual(res, [3198, 1601, 3195, 1598]);
			}

			destroy();
			assert(A.reactions === null);
			assert(B.reactions === null);
		};
	});

	test('an effect destroyed during teardown keeps the version of its last run', () => {
		const count = source(0);
		let tracked: Effect;
		const destroy = effect_root(() => {
			tracked = effect(() => {
				$.get(count);
				return () => destroy();
			});
		});

		return () => {
			flushSync();
			const version = tracked.wv;
			flushSync(() => set(count, 1));
			assert.equal(tracked.wv, version);
		};
	});

	test('effects correctly handle unowned derived values that do not change', () => {
		const log: number[] = [];

		return () => {
			let count = state(0);
			const read = () => {
				const x = derived(() => ({ count: $.get(count) }));
				return $.get(x);
			};
			const derivedCount = derived(() => read().count);

			const destroy = effect_root(() => {
				user_effect(() => {
					log.push($.get(derivedCount));
				});
			});

			flushSync(() => set(count, 1));
			// Ensure we're not leaking consumers
			assert.deepEqual(count.reactions?.length, 1);
			flushSync(() => set(count, 2));
			// Ensure we're not leaking consumers
			assert.deepEqual(count.reactions?.length, 1);
			flushSync(() => set(count, 3));
			// Ensure we're not leaking consumers
			assert.deepEqual(count.reactions?.length, 1);
			assert.deepEqual(log, [0, 1, 2, 3]);

			destroy();
		};
	});

	test('correctly cleanup unowned nested derived values', () => {
		return () => {
			const nested: Derived<string>[] = [];

			const a = state(0);
			const b = state(0);
			let c: any;

			const destroy = effect_root(() => {
				c = derived(() => {
					const a_2 = derived(() => $.get(a) + '!');
					const b_2 = derived(() => $.get(b) + '?');
					nested.push(a_2, b_2);

					return { a: $.get(a_2), b: $.get(b_2) };
				});
			});

			$.get(c);

			flushSync(() => set(a, 1));

			$.get(c);

			flushSync(() => set(b, 1));

			$.get(c);

			destroy();

			assert.equal(a.reactions, null);
			assert.equal(b.reactions, null);
		};
	});

	// outside of test function so that they are unowned signals
	let count = state(0);
	let calc = derived(() => {
		if ($.get(count) >= 2) {
			return 'limit';
		}
		return $.get(count) * 2;
	});

	test('effect with derived using unowned derived every time', () => {
		const log: Array<number | string> = [];

		const destroy = effect_root(() => {
			user_effect(() => {
				log.push($.get(calc));
				$.get(calc);
			});
		});

		return () => {
			flushSync(() => set(count, 1));
			flushSync(() => set(count, 2));
			flushSync(() => set(count, 3));
			flushSync(() => set(count, 4));
			flushSync(() => set(count, 0));
			// Ensure we're not leaking consumers
			assert.deepEqual(count.reactions?.length, 1);
			assert.deepEqual(calc.reactions?.length, 1);
			assert.deepEqual(log, [0, 2, 'limit', 0]);
			destroy();
			// Ensure we're not leaking consumers
			assert.deepEqual(count.reactions, null);
			assert.deepEqual(calc.reactions, null);
		};
	});

	let no_deps = derived(() => {
		return [];
	});

	test('two effects with an unowned derived that has no dependencies', () => {
		const log: Array<Array<any>> = [];

		render_effect(() => {
			log.push($.get(no_deps));
		});

		render_effect(() => {
			log.push($.get(no_deps));
		});

		return () => {
			flushSync();
			assert.deepEqual(log, [[], []]);
		};
	});

	test('two effects with an unowned derived that has some dependencies', () => {
		const log: Array<Array<any>> = [];

		return () => {
			let some_state = state({});
			let some_deps = derived(() => {
				return [$.get(some_state)];
			});
			let destroy2: any;

			const destroy = effect_root(() => {
				render_effect(() => {
					$.untrack(() => {
						log.push($.get(some_deps));
					});
				});

				destroy2 = effect_root(() => {
					render_effect(() => {
						log.push($.get(some_deps));
					});

					render_effect(() => {
						log.push($.get(some_deps));
					});
				});
			});

			set(some_state, {});
			flushSync();

			assert.deepEqual(log, [[{}], [{}], [{}], [{}], [{}]]);

			destroy2();

			set(some_state, {});
			flushSync();

			assert.deepEqual(log, [[{}], [{}], [{}], [{}], [{}]]);

			log.length = 0;

			const destroy3 = effect_root(() => {
				render_effect(() => {
					$.untrack(() => {
						log.push($.get(some_deps));
					});
					log.push($.get(some_deps));
				});
			});

			set(some_state, {});
			flushSync();

			assert.deepEqual(log, [[{}], [{}], [{}], [{}]]);

			destroy3();

			assert(some_state.reactions === null);

			destroy();

			assert(some_state.reactions === null);
		};
	});

	it.each([false, true])(
		'resets update counts for writes during traversal (tick: %s)',
		async (use_tick) => {
			const trigger = state(0);
			const item = source(0);
			const counts: number[] = [];

			const destroy = effect_root(() => {
				block(() => {
					// Like each block item sources, this is first written during traversal,
					// after the batch has already started processing.
					internal_set(item, $.get(trigger));
					counts.push(item.updated?.get('')?.count ?? 0);
				});
			});

			try {
				for (let i = 1; i <= 12; i++) {
					set(trigger, i);
					if (use_tick) {
						await tick();
					} else {
						flushSync();
					}

					assert.equal(item.v, i);
					assert.isNull(item.updated);
				}
				assert.deepEqual(counts, [0, ...Array(12).fill(1)]);
			} finally {
				destroy();
			}
		}
	);

	it('cleans up update stacks recorded before flushing', () => {
		const value = source(0);
		const destroy = effect_root(() => {
			block(() => {
				for (let i = 1; i <= 6; i++) {
					internal_set(value, i);
					assert.equal(value.updated?.get('')?.count, i);
					assert.equal(value.updated?.size, i <= 5 ? 1 : 2);
				}
			});
		});

		try {
			assert.equal(value.updated?.size, 2);
			flushSync();
			assert.isNull(value.updated);
			assert.equal(source_stacks.size, 0);
		} finally {
			destroy();
		}
	});

	it('retains update counts across batches within a flush', () => {
		push({}, true);
		const trigger = state(0);
		const value = source(0);
		const counts: number[] = [];
		const stacks: number[] = [];
		const destroy = effect_root(() => {
			user_effect(() => {
				const n = $.get(trigger) + 1;
				internal_set(value, n);
				counts.push(value.updated?.get('')?.count ?? 0);
				stacks.push(value.updated?.size ?? 0);
				if (n < 7) set(trigger, n);
			});
		});

		try {
			flushSync();
			assert.deepEqual(counts, [1, 2, 3, 4, 5, 6, 7]);
			assert.deepEqual(stacks, [1, 1, 1, 1, 1, 2, 2]);
			assert.isNull(value.updated);
			assert.equal(source_stacks.size, 0);
		} finally {
			destroy();
			pop();
		}
	});

	it('cleans up traversal update counts when an effect throws', () => {
		const trigger = state(false);
		const value = source(0);
		const destroy = effect_root(() => {
			block(() => {
				if ($.get(trigger)) {
					internal_set(value, 1);
					throw new Error('boom');
				}
			});
		});

		try {
			set(trigger, true);
			assert.throws(() => flushSync(), 'boom');
			assert.isNull(value.updated);
			assert.equal(source_stacks.size, 0);
		} finally {
			destroy();
		}
	});

	it.each([false, true])(
		'processes successive batches without growing the stack (async: %s)',
		(async_mode) => {
			if (async_mode) enable_async_mode_flag();
			push({}, true);
			const value = state(0);
			const depths: number[] = [];
			const limit = Error.stackTraceLimit;
			const destroy = effect_root(() => {
				user_effect(() => {
					const n = $.get(value);
					if (n === 0 || n === 20) {
						depths.push(new Error().stack!.split('\n').length);
					}
					if (n < 20) set(value, n + 1);
				});
			});

			try {
				// The default limit hides the recursive batch-processing frames.
				Error.stackTraceLimit = Infinity;
				flushSync();
				assert.equal($.get(value), 20);
				assert.lengthOf(depths, 2);
				assert.equal(depths[1], depths[0]);
			} finally {
				Error.stackTraceLimit = limit;
				destroy();
				pop();
				if (async_mode) disable_async_mode_flag();
			}
		}
	);

	test('schedules rerun when writing to signal before reading it', (runes) => {
		if (!runes) return () => {};

		const error = console.error;
		console.error = noop;

		const value = state({ count: 0 });
		user_effect(() => {
			set(value, { count: 0 });
			$.get(value);
		});

		return () => {
			let errored = false;
			try {
				flushSync();
			} catch (e: any) {
				assert.include(e.message, 'effect_update_depth_exceeded');
				errored = true;
			} finally {
				assert.equal(errored, true);
				console.error = error;
			}
		};
	});

	test('schedules rerun when updating deeply nested value', (runes) => {
		if (!runes) return () => {};

		const error = console.error;
		console.error = noop;

		const value = proxy({ a: { b: { c: 0 } } });
		user_effect(() => {
			value.a.b.c += 1;
		});

		return () => {
			let errored = false;
			try {
				flushSync();
			} catch (e: any) {
				assert.include(e.message, 'effect_update_depth_exceeded');
				errored = true;
			} finally {
				assert.equal(errored, true);
				console.error = error;
			}
		};
	});

	test.skip('schedules rerun when writing to signal before reading it', (runes) => {
		if (!runes) return () => {};

		const error = console.error;
		console.error = noop;

		const value = proxy({ arr: [] });
		user_effect(() => {
			value.arr = [];
			value.arr;
		});

		return () => {
			let errored = false;
			try {
				flushSync();
			} catch (e: any) {
				assert.include(e.message, 'effect_update_depth_exceeded');
				errored = true;
			} finally {
				assert.equal(errored, true);
				console.error = error;
			}
		};
	});

	test('schedules rerun when writing to signal before reading it from derived', (runes) => {
		if (!runes) return () => {};
		let log: any[] = [];

		const value = state(1);
		const double = derived(() => $.get(value) * 2);

		user_effect(() => {
			set(value, 10);
			log.push($.get(double));
		});

		return () => {
			flushSync();
			assert.deepEqual(log, [20]);
		};
	});

	test('schedules rerun when writing to signal after reading it from derived', (runes) => {
		if (!runes) return () => {};
		let log: any[] = [];

		const value = state(1);
		const double = derived(() => $.get(value) * 2);

		user_effect(() => {
			log.push($.get(double));
			set(value, 10);
		});

		return () => {
			flushSync();
			assert.deepEqual(log, [2, 20]);
		};
	});

	test('a write marks shared deriveds once', () => {
		const input = state(0);
		const { value } = create_diamond_chain(input, 6);
		const log: number[] = [];

		render_effect(() => {
			log.push($.get(value));
		});

		let visits = 0;
		let reactions = value.reactions;
		Object.defineProperty(value, 'reactions', {
			get() {
				visits++;
				return reactions;
			},
			set(value) {
				reactions = value;
			}
		});

		return () => {
			for (let i = 1; i <= 3; i++) {
				visits = 0;
				set(input, i);
				// there are 2 ** 6 paths from `input` to `value`
				assert.equal(visits, 1);
				flushSync();
			}

			assert.deepEqual(log, [0, 1, 2, 3]);
		};
	});

	for (const async of [false, true]) {
		test(`self-invalidation walks shared deriveds once (async: ${async})`, () => {
			if (async) enable_async_mode_flag();

			const a = state(0);
			const b = state(0);
			const trigger = state(0);
			const log: number[] = [];
			const { value } = create_diamond_chain(
				derived(() => $.get(a) + $.get(b)),
				6
			);

			let visits = 0;
			let reactions = value.reactions;
			Object.defineProperty(value, 'reactions', {
				get() {
					visits++;
					return reactions;
				},
				set(value) {
					reactions = value;
				}
			});

			effect(() => {
				log.push($.get(value));
			});

			effect(() => {
				set(a, $.get(trigger));
				set(b, $.get(trigger));
				// Count the self-invalidation walk, not the initial marking of reactions.
				visits = 0;
			});

			return () => {
				try {
					flushSync();
					for (let i = 1; i <= 3; i++) {
						flushSync(() => set(trigger, i));
						assert.equal(visits, 1);
					}
					assert.deepEqual(log, [0, 2, 4, 6]);
				} finally {
					disable_async_mode_flag();
				}
			};
		});

		test(`a direct derived write still self-invalidates after an indirect write (async: ${async})`, () => {
			if (async) enable_async_mode_flag();

			const value = state(0);
			const shared = derived(() => $.get(value) % 2);
			const a = derived(() => $.get(shared));
			const b = derived(() => $.get(shared));
			const total = derived(() => $.get(a) + $.get(b));
			const log: number[] = [];

			effect(() => {
				log.push($.get(total));
				set(value, 2);
				// The first walk reaches total indirectly. The second must still mark
				// the effect DIRTY, even though the upstream derived value is unchanged.
				set(total, 10);
			});

			return () => {
				try {
					flushSync();
					assert.deepEqual(log, [0, 10]);
				} finally {
					disable_async_mode_flag();
				}
			};
		});

		for (const next of [1, 2]) {
			test(`self-invalidation through shared deriveds respects equality (async: ${async}, next: ${next})`, () => {
				if (async) enable_async_mode_flag();

				const value = state(0);
				const shared = derived(() => $.get(value) % 2);
				const a = derived(() => $.get(shared));
				const b = derived(() => $.get(shared));
				const total = derived(() => $.get(a) + $.get(b));
				const log: number[] = [];

				effect(() => {
					log.push($.get(total));
					set(value, next);
				});

				return () => {
					try {
						flushSync();
						assert.deepEqual(log, next === 1 ? [0, 2] : [0]);
					} finally {
						disable_async_mode_flag();
					}
				};
			});
		}
	}

	test('effect teardown is removed on re-run', () => {
		const count = state(0);
		let first = true;
		let teardown = 0;

		user_effect(() => {
			$.get(count);
			if (first) {
				first = false;
				return () => {
					teardown += 1;
				};
			}
		});

		return () => {
			flushSync(() => set(count, 1));
			flushSync(() => set(count, 2));
			assert.equal(teardown, 1);
		};
	});

	test('creating effects within a derived correctly handles ownership', () => {
		const log: Array<number | string> = [];
		let a: Value<unknown>;
		let inner: Value<string | number>;
		let outer: Value<string | number>;

		const destroy = effect_root(() => {
			inner = state(0);
			outer = state(0);

			render_effect(() => {
				a = derived(() => {
					log.push('outer', $.get(outer));
					effect(() => {
						log.push('inner', $.get(inner));
					});
					return $.get(outer);
				});
			});
		});

		return () => {
			flushSync(() => {
				$.get(a);
			});
			assert.deepEqual(log, ['outer', 0, 'inner', 0]);
			log.length = 0;
			flushSync(() => {
				set(inner, 1);
				$.get(a);
			});
			assert.deepEqual(log, ['inner', 1]);
			log.length = 0;
			flushSync(() => {
				set(outer, 1);
				$.get(a);
			});
			assert.deepEqual(log, ['outer', 1, 'inner', 1]);
			log.length = 0;
			flushSync(() => {
				set(inner, 2);
				$.get(a);
			});
			assert.deepEqual(log, ['inner', 2]);
			destroy();
		};
	});

	test('owned deriveds correctly cleanup when no longer connected to graph', () => {
		let a: Derived<unknown>;
		let s = state(0);

		const destroy = effect_root(() => {
			render_effect(() => {
				a = derived(() => {
					$.get(s);
				});
				$.get(a);
			});
		});

		return () => {
			flushSync();
			assert.equal(a?.deps?.length, 1);
			assert.equal(s?.reactions?.length, 1);
			destroy();
			assert.equal(s?.reactions, null);
		};
	});

	test('mixed nested deriveds correctly cleanup when no longer connected to graph #1', () => {
		let a: Derived<unknown>;
		let b: Derived<unknown>;
		let s = state(0);

		const destroy = effect_root(() => {
			render_effect(() => {
				a = derived(() => {
					b = derived(() => {
						$.get(s);
					});
					$.untrack(() => {
						$.get(b);
					});
					$.get(s);
				});
				$.get(a);
			});
		});

		return () => {
			flushSync();
			assert.equal(a?.deps?.length, 1);
			assert.equal(s?.reactions?.length, 1);
			destroy();
			assert.equal(s?.reactions, null);
		};
	});

	test('mixed nested deriveds correctly cleanup when no longer connected to graph #2', () => {
		let a: Derived<unknown>;
		let b: Derived<unknown>;
		let s = state(0);

		const destroy = effect_root(() => {
			render_effect(() => {
				a = derived(() => {
					b = derived(() => {
						$.get(s);
					});
					effect_root(() => {
						$.get(b);
					});
					$.get(s);
				});
				$.get(a);
			});
		});

		return () => {
			flushSync();
			assert.equal(a?.deps?.length, 1);
			assert.equal(s?.reactions?.length, 1);
			destroy();
			assert.equal(s?.reactions, null);
		};
	});

	test('mixed nested deriveds correctly cleanup when no longer connected to graph #3', () => {
		let a: Derived<unknown>;
		let b: Derived<unknown>;
		let s = state(0);
		let logs: any[] = [];

		const destroy = effect_root(() => {
			render_effect(() => {
				a = derived(() => {
					b = derived(() => {
						return $.get(s);
					});
					effect_root(() => {
						$.get(b);
					});
					render_effect(() => {
						logs.push($.get(b));
					});
					$.get(s);
				});
				$.get(a);
			});
		});

		return () => {
			flushSync();
			assert.equal(a?.deps?.length, 1);
			assert.equal(s?.reactions?.length, 2);

			set(s, 1);
			flushSync();

			assert.deepEqual(logs, [0, 1]);

			destroy();
			assert.equal(s?.reactions, null);
		};
	});

	test('deriveds update upon reconnection #1', () => {
		let a = state(false);
		let b = state(false);

		let c = derived(() => $.get(a));
		let d = derived(() => $.get(c));

		let last: Record<string, boolean | null> = {};

		render_effect(() => {
			last = {
				a: $.get(a),
				b: $.get(b),
				c: $.get(c),
				d: $.get(a) || $.get(b) ? $.get(d) : null
			};
		});

		return () => {
			assert.deepEqual(last, { a: false, b: false, c: false, d: null });

			flushSync(() => set(a, true));
			flushSync(() => set(b, true));
			assert.deepEqual(last, { a: true, b: true, c: true, d: true });

			flushSync(() => set(a, false));
			flushSync(() => set(b, false));
			assert.deepEqual(last, { a: false, b: false, c: false, d: null });

			flushSync(() => set(a, true));
			flushSync(() => set(b, true));
			assert.deepEqual(last, { a: true, b: true, c: true, d: true });

			flushSync(() => set(a, false));
			flushSync(() => set(b, false));
			assert.deepEqual(last, { a: false, b: false, c: false, d: null });

			flushSync(() => set(b, true));
			assert.deepEqual(last, { a: false, b: true, c: false, d: false });
		};
	});

	test('deriveds update upon reconnection #2', () => {
		let a = state(false);
		let b = state(false);
		let c = state(false);

		let d = derived(() => $.get(a) || $.get(b));

		let branch = '';

		render_effect(() => {
			if ($.get(c) && !$.get(d)) {
				branch = 'if';
			} else {
				branch = 'else';
			}
		});

		return () => {
			assert.deepEqual(branch, 'else');

			flushSync(() => set(c, true));
			assert.deepEqual(branch, 'if');

			flushSync(() => set(a, true));
			assert.deepEqual(branch, 'else');

			set(a, false);
			set(b, false);
			set(c, false);
			flushSync();
			assert.deepEqual(branch, 'else');

			flushSync(() => set(c, true));
			assert.deepEqual(branch, 'if');

			flushSync(() => set(b, true));
			assert.deepEqual(branch, 'else');

			set(a, false);
			set(b, false);
			set(c, false);
			flushSync();
			assert.deepEqual(branch, 'else');

			flushSync(() => set(c, true));
			assert.deepEqual(branch, 'if');
		};
	});

	test('deriveds update upon reconnection #3', () => {
		let a = state(false);
		let b = state(false);

		let c = derived(() => $.get(a) || $.get(b));
		let d = derived(() => $.get(c));
		let e = derived(() => $.get(d));

		return () => {
			const log: string[] = [];
			let destroy = effect_root(() => {
				render_effect(() => {
					$.get(e);
					log.push('init');
				});
			});
			destroy();

			destroy = effect_root(() => {
				render_effect(() => {
					$.get(e);
					log.push('update');
				});
			});

			assert.deepEqual(log, ['init', 'update']);

			set(a, true);
			flushSync();

			assert.deepEqual(log, ['init', 'update', 'update']);
		};
	});

	for (const depth of [18, 20]) {
		for (const changed of [false, true]) {
			test(`reconnecting derived validation bounds diamond work (depth ${depth}, ${changed ? 'changed' : 'unchanged'})`, () => {
				return () => {
					const input = state(0);
					const chain = create_diamond_chain(input, depth);
					let seen = -1;
					const mount = () =>
						effect_root(() => {
							render_effect(() => {
								seen = $.get(chain.value);
							});
						});

					// Run while connected first, then leave the previously run graph disconnected.
					mount()();
					assert.equal(input.reactions, null);
					const checks = count_dependency_checks(chain.values);
					if (changed) flushSync(() => set(input, 1));

					for (let read = 0; read < 2; read++) {
						checks.count = 0;
						const destroy = mount();
						try {
							assert.equal(seen, Number(changed));
							assert.deepEqual(
								chain.runs,
								chain.values.map(() => 1 + Number(changed))
							);
							assert.isAtMost(checks.count, 4 * chain.values.length);
							assert.isAtLeast(checks.count, chain.values.length);
							if (read === 1) {
								// No intervening write: the first read's memo must already have expired.
								assert.equal(checks.count, chain.edges);
								flushSync(() => set(input, 2));
								assert.equal(seen, 2);
								assert.deepEqual(
									chain.runs,
									chain.values.map(() => 2 + Number(changed))
								);
							}
						} finally {
							destroy();
						}
						assert.equal(input.reactions, null);
						assert.isTrue(chain.values.every((value) => value.reactions === null));
					}
				};
			});
		}
	}

	for (const changed of [false, true]) {
		test(`nonreactive derived validation bounds diamond work (${changed ? 'changed' : 'unchanged'})`, () => {
			return () => {
				const input = state(0);
				const chain = create_diamond_chain(input, 20);
				assert.equal($.active_reaction, null);
				assert.equal($.get(chain.value), 0);
				const checks = count_dependency_checks(chain.values);
				if (changed) set(input, 1);

				for (let read = 0; read < 2; read++) {
					checks.count = 0;
					assert.equal($.get(chain.value), Number(changed));
					assert.deepEqual(
						chain.runs,
						chain.values.map(() => 1 + Number(changed))
					);
					assert.isAtMost(checks.count, 4 * chain.values.length);
					// Even two reads in the same handler need separate checks.
					assert.isAtLeast(checks.count, chain.values.length);
					assert.equal(input.reactions, null);
					assert.isTrue(
						chain.values.every((value) => value.reactions === null && (value.f & CONNECTED) === 0)
					);
				}

				set(input, 2);
				assert.equal($.get(chain.value), 2);
				assert.deepEqual(
					chain.runs,
					chain.values.map(() => 2 + Number(changed))
				);
				assert.equal(input.reactions, null);
			};
		});
	}

	test('nonreactive derived validation also bounds untracked reads inside effects', () => {
		const input = state(0);
		const chain = create_diamond_chain(input, 18);
		$.get(chain.value);
		const checks = count_dependency_checks(chain.values);

		return () => {
			let seen = -1;
			const destroy = effect_root(() => {
				render_effect(() => {
					seen = $.untrack(() => $.get(chain.value));
				});
			});
			try {
				assert.equal(seen, 0);
				assert.equal(checks.count, chain.edges);
				assert.equal(input.reactions, null);
				assert.isTrue(
					chain.values.every((value) => value.reactions === null && (value.f & CONNECTED) === 0)
				);
			} finally {
				destroy();
			}
		};
	});

	for (const during of [false, true]) {
		test(`reconnecting derived validation invalidates memo on writes ${during ? 'during' : 'between'} cached checks`, () => {
			return () => {
				const input = state(0);
				const trigger = state(0);
				const chain = create_diamond_chain(input, 1);
				const writer = derived(() => {
					if ($.get(trigger)) {
						internal_set(input, 1);
					}
					return 0; // The writer's own result version must not change.
				});
				const checked = during
					? derived(() => {
							const value = $.get(chain.value);
							$.get(writer);
							return value;
						})
					: chain.value;
				const again = derived(() => $.get(checked));
				const result = derived(() => {
					$.get(checked);
					if (!during) $.get(writer);
					return $.get(again);
				});
				let seen = -1;
				const mount = () =>
					effect_root(() => {
						render_effect(() => {
							seen = $.get(result);
						});
					});

				mount()();
				flushSync(() => set(trigger, 1));
				const destroy = mount();
				try {
					assert.equal(seen, 1);
					assert.deepEqual(
						chain.runs,
						chain.values.map(() => 2)
					);
				} finally {
					destroy();
				}
				assert.equal(input.reactions, null);
				assert.equal(trigger.reactions, null);
			};
		});
	}

	test('reconnecting derived validation invalidates memo when a dependency is aborted', () => {
		return () => {
			const trigger = state(0);
			let runs = 0;
			const leaf = derived(() => {
				$.get_abort_signal($.active_reaction!);
				return ++runs;
			});
			const a = derived(() => $.get(leaf));
			const destroy_listener = effect_root(() => {
				render_effect(() => {
					$.get(leaf);
				});
			});
			const abort = derived(() => {
				if ($.get(trigger)) {
					destroy_listener();
				}
				return 0;
			});
			const c = derived(() => $.get(a));
			const result = derived(() => {
				$.get(a);
				$.get(abort);
				return $.get(c);
			});
			let seen = -1;
			const mount = () =>
				effect_root(() => {
					render_effect(() => {
						seen = $.get(result);
					});
				});

			mount()();
			flushSync(() => set(trigger, 1));
			const destroy = mount();
			try {
				assert.equal(seen, 2);
				assert.equal(runs, 2);
			} finally {
				destroy();
				destroy_listener();
			}
			assert.equal(trigger.reactions, null);
		};
	});

	test('reconnecting derived validation marks a cached dependency clean when it connects', () => {
		const input = state(0);
		const trigger = state(0);
		const a = derived(() => $.get(input));
		const b = derived(() => {
			if ($.get(trigger)) render_effect(() => void $.get(a));
			return 0;
		});
		const c = derived(() => $.get(a));
		const result = derived(() => $.get(a) + $.get(b) + $.get(c));
		let seen = -1;
		const mount = () =>
			effect_root(() => {
				render_effect(() => {
					seen = $.get(result);
				});
			});

		return () => {
			mount()();
			flushSync(() => set(trigger, 1));
			const destroy = mount();
			try {
				assert.equal(seen, 0);
				assert.equal(a.f & CONNECTED, CONNECTED);
				assert.equal(a.f & (DIRTY | MAYBE_DIRTY), 0);
			} finally {
				destroy();
			}
		};
	});

	test('reconnecting derived validation expires memo after an exception', () => {
		return () => {
			const input = state(0);
			const chain = create_diamond_chain(input, 18);
			let seen = -1;
			let caught: unknown;
			const mount = () =>
				effect_root(() => {
					render_effect(() => {
						try {
							seen = $.get(chain.value);
						} catch (error) {
							caught = error;
						}
					});
				});
			mount()();

			const error = new Error('validation failed');
			let fail = true;
			const checks = count_dependency_checks(chain.values, () => {
				// Throw from validation itself, after checking a dependency.
				if (fail && checks.count === 2) throw error;
			});
			mount()();
			assert.equal(caught, error);
			assert.equal(input.reactions, null);

			fail = false;
			caught = undefined;
			checks.count = 0;
			const destroy = mount();
			try {
				assert.equal(caught, undefined);
				assert.equal(seen, 0);
				// No write clears the memo for us: the throwing read must do so in finally.
				assert.equal(checks.count, chain.edges);
				flushSync(() => set(input, 1));
				assert.equal(seen, 1);
			} finally {
				destroy();
			}
			assert.equal(input.reactions, null);
		};
	});

	it('caches a connected derived that reconnects a dependency in a batch view', () => {
		enable_async_mode_flag();
		const show = source(false);
		const input = source(1);
		const extra = derived(() => $.get(input));
		const value = derived(() => ($.get(show) ? $.get(extra) : 0));
		$.get(extra); // initialized but disconnected
		const destroy = effect_root(() => {
			render_effect(() => void $.get(value));
		});

		try {
			fork(() => {
				set(show, true);
				assert.equal($.get(value), 1);
				assert.ok(view_cache?.has(value));

				set(input, 2);
				assert.equal($.get(value), 2);
			}).discard();
		} finally {
			destroy();
			disable_async_mode_flag();
		}
	});

	it('nonreactive derived validation bounds diamond work in a batch view', () => {
		enable_async_mode_flag();
		try {
			const input = source(0);
			const chain = create_diamond_chain(input, 20);
			// Run in the real world first, so that the view checks the global runs.
			assert.equal($.get(chain.value), 0);
			const checks = count_dependency_checks(chain.values);

			const f = fork(() => {
				for (let read = 0; read < 2; read++) {
					checks.count = 0;
					assert.equal($.get(chain.value), 0);
					assert.deepEqual(
						chain.runs,
						chain.values.map(() => 1)
					);
					assert.isBelow(checks.count, 100_000 + 100 * chain.values.length);
					// Each read has its own, lazily allocated memo.
					assert.isAbove(checks.count, 100_000 - 10 * chain.values.length);
				}
			});
			f.discard();
			assert.equal(input.reactions, null);
			assert.isTrue(chain.values.every((value) => (value.f & CONNECTED) === 0));
		} finally {
			disable_async_mode_flag();
		}
	});

	for (const same of [false, true]) {
		it(`batch view validation memo is invalidated by ${same ? 'writing the real value' : 'a write'} during the read`, () => {
			enable_async_mode_flag();
			try {
				const input = source(0);
				const other = source(0);
				const trigger = source(0);
				const chain = create_diamond_chain(input, 18);
				const value = derived(() => $.get(other));
				let checks_at_write = 0;
				let checks: { count: number };
				const result = derived(() => {
					$.get(trigger);
					// Checking the chain allocates the memo...
					$.get(chain.value);
					// ...which then holds what the view resolved for `value`.
					const before = $.get(value);
					if ($.get(trigger)) {
						checks_at_write = checks.count;
						// Writing the real value doesn't allocate a version, but changes what the view holds.
						$.untrack(() => set(other, same ? 0 : 2));
					}
					return [before, $.get(value)];
				});

				assert.deepEqual($.get(result), [0, 0]);
				checks = count_dependency_checks(chain.values);

				const f = fork(() => {
					if (same) set(other, 1);
					set(trigger, 1);
					assert.deepEqual($.get(result), same ? [1, 0] : [0, 2]);
					assert.isAbove(checks_at_write, 100_000);
				});
				f.discard();
				assert.deepEqual($.get(result), [0, 0]);
			} finally {
				disable_async_mode_flag();
			}
		});
	}

	it('batch view validation memo expires after an exception', () => {
		enable_async_mode_flag();
		try {
			const input = source(0);
			const chain = create_diamond_chain(input, 18);
			assert.equal($.get(chain.value), 0);

			const error = new Error('validation failed');
			let fail = true;
			const checks = count_dependency_checks(chain.values, () => {
				// Throw from validation itself, after the lazy memo has been allocated.
				if (fail && checks.count === 100_001) throw error;
			});

			const f = fork(() => {
				assert.throws(() => $.get(chain.value), 'validation failed');

				fail = false;
				checks.count = 0;
				assert.equal($.get(chain.value), 0);
				// No write clears the memo for us: the throwing read must do so in finally.
				assert.isAbove(checks.count, 100_000);
				assert.isBelow(checks.count, 100_000 + 100 * chain.values.length);
			});
			f.discard();
		} finally {
			disable_async_mode_flag();
		}
	});

	test('unowned deriveds are not added as reactions', () => {
		var count = state(0);

		function create_derived() {
			return derived(() => $.get(count) * 2);
		}

		return () => {
			let d = create_derived();
			assert.equal($.get(d), 0);
			assert.equal(count.reactions, null);
			assert.equal(d.deps?.length, 1);

			set(count, 1);
			assert.equal($.get(d), 2);
			assert.equal(count.reactions, null);
			assert.equal(d.deps?.length, 1);

			d = create_derived();
			assert.equal($.get(d), 2);
			assert.equal(count.reactions, null);
			assert.equal(d.deps?.length, 1);
		};
	});

	test('unowned deriveds are correctly connected and disconnected from the graph', () => {
		var count = state(0);

		function create_derived() {
			return derived(() => $.get(count) * 2);
		}

		return () => {
			let d = create_derived();

			const destroy = effect_root(() => {
				render_effect(() => {
					assert.equal($.get(d), 0);
				});
			});

			assert.equal($.get(d), 0);
			assert.equal(count.reactions?.length, 1);
			assert.equal(d.deps?.length, 1);

			set(count, 1);
			assert.equal($.get(d), 2);
			assert.equal(count.reactions?.length, 1);
			assert.equal(d.deps?.length, 1);

			destroy();

			assert.equal(count.reactions, null);

			set(count, 2);
			assert.equal($.get(d), 4);
			assert.equal(count.reactions, null);
			assert.equal(d.deps?.length, 1);
		};
	});

	test('unowned deriveds dependencies are correctly de-duped', () => {
		return () => {
			let a = state(0);
			let b = state(true);
			let c = derived(() => $.get(a));
			let d = derived(() => ($.get(b) ? 1 : $.get(a) + $.get(c) + $.get(a)));

			$.get(d);

			assert.equal(d.deps?.length, 1);

			$.get(d);

			set(a, 1);
			set(b, false);

			$.get(d);

			assert.equal(d.deps?.length, 3);
		};
	});

	test('unowned deriveds correctly update', () => {
		return () => {
			const arr1 = proxy<{ a: number }[]>([]);
			const arr2 = proxy([]);
			const combined = derived(() => [...arr1, ...arr2]);
			const derived_length = derived(() => $.get(combined).length);

			assert.deepEqual($.get(combined), []);
			assert.equal($.get(derived_length), 0);

			arr1.push({ a: 1 });

			assert.deepEqual($.get(combined), [{ a: 1 }]);
			assert.equal($.get(derived_length), 1);
		};
	});

	test('deriveds do not depend on state they own', () => {
		return () => {
			let s;

			const d = derived(() => {
				s = state(0);
				return $.get(s);
			});

			assert.equal($.get(d), 0);

			set(s!, 1);
			assert.equal($.get(d), 0);
		};
	});

	test('effects do depend on state they own', (runes) => {
		// This behavior is important for use cases like a Resource class
		// which shares its instance between multiple effects and triggers
		// rerenders by self-invalidating its state.
		const log: number[] = [];

		let count: any;

		if (runes) {
			// We will make this the new default behavior once it's stable but until then
			// we need to keep the old behavior to not break existing code.
			enable_async_mode_flag();
		}

		effect(() => {
			if (!count || $.get<number>(count) < 2) {
				count ||= state(0);
				log.push($.get(count));
				set(count, $.get<number>(count) + 1);
			}
		});

		return () => {
			try {
				flushSync();
				if (runes) {
					assert.deepEqual(log, [0, 1]);
				} else {
					assert.deepEqual(log, [0]);
				}
			} finally {
				disable_async_mode_flag();
			}
		};
	});

	test('nested effects depend on state of upper effects', () => {
		const logs: number[] = [];
		let raw: Source<number>;
		let proxied: { current: number };

		user_effect(() => {
			raw = state(0);
			proxied = proxy({ current: 0 });

			// We need those separate, else one working and rerunning the effect
			// could mask the other one not rerunning
			user_effect(() => {
				logs.push($.get(raw));
			});

			user_effect(() => {
				logs.push(proxied.current);
			});
		});

		return () => {
			flushSync();
			set(raw, $.get(raw) + 1);
			proxied.current += 1;
			flushSync();
			assert.deepEqual(logs, [0, 0, 1, 1]);
		};
	});

	test('nested effects depend on state of upper effects', () => {
		const logs: number[] = [];

		user_pre_effect(() => {
			const raw = state(0);
			const proxied = proxy({ current: 0 });

			// We need those separate, else one working and rerunning the effect
			// could mask the other one not rerunning
			user_pre_effect(() => {
				logs.push($.get(raw));
			});

			user_pre_effect(() => {
				logs.push(proxied.current);
			});

			// Important so that the updating effect is not running
			// together with the reading effects
			flushSync();

			user_pre_effect(() => {
				$.untrack(() => {
					set(raw, $.get(raw) + 1);
					proxied.current += 1;
				});
			});
		});

		return () => {
			flushSync();
			assert.deepEqual(logs, [0, 0, 1, 1]);
		};
	});

	test('Object.hasOwn tracks inherited proxy properties in unowned deriveds', () => {
		const value = proxy({});

		return () => {
			const owns_to_string = derived(() => Object.hasOwn(value, 'toString'));

			assert.isFalse($.get(owns_to_string));

			Reflect.set(value, 'toString', 'own');
			assert.isTrue($.get(owns_to_string));

			Reflect.deleteProperty(value, 'toString');
			assert.isFalse($.get(owns_to_string));
		};
	});

	test('direct reads track shadowing without an ownership check', () => {
		const value = proxy({});
		const log: string[] = [];

		render_effect(() => {
			log.push(value.toString());
		});

		return () => {
			flushSync(() => {
				value.toString = () => 'own';
			});
			flushSync(() => {
				Reflect.deleteProperty(value, 'toString');
			});

			assert.deepEqual(log, ['[object Object]', 'own', '[object Object]']);
		};
	});

	test('an inherited getter preserves the receiver after an ownership check', () => {
		const value = proxy({});

		render_effect(() => {
			Object.hasOwn(value, '__proto__');
		});

		return () => {
			assert.equal(Reflect.get(value, '__proto__', []), Array.prototype);
		};
	});

	test('deleting an absent proxy property does not retrigger key effects', (runes) => {
		if (!runes) return () => {};

		const value = proxy<{ other?: string }>({ other: 'own' });
		const log: string[][] = [];

		render_effect(() => {
			log.push(Object.keys(value));
			delete value.other;
			Reflect.deleteProperty(value, 'toString');
		});

		return () => {
			flushSync();
			assert.deepEqual(log, [['other'], []]);
		};
	});

	test('a teardown sees its own deletion when the same flush already deleted the property', () => {
		const value = proxy<{ x?: number; y?: number }>({ x: 1, y: 2 });
		const owns_x = derived(() => Object.hasOwn(value, 'x'));
		const keys = derived(() => Reflect.ownKeys(value));
		const enumerable_keys = derived(() => Object.keys(value));
		const log: unknown[] = [];
		const key_changes: string[][] = [];

		// Update this derived before the teardown, so it has already seen both deletions.
		render_effect(() => {
			key_changes.push($.get(enumerable_keys));
		});

		render_effect(() => {
			if ('x' in value) {
				// Cache a derived that tracks only the proxy's key version.
				$.get(keys);
				return () => {
					log.push(value.x, $.get(owns_x), $.get(keys));
					delete value.x;
					const remaining = $.get(keys);
					log.push(value.x, $.get(owns_x), remaining, $.get(enumerable_keys));

					delete value.x;
					assert.strictEqual($.get(keys), remaining);
				};
			}
		});

		return () => {
			flushSync(() => {
				delete value.x;
				delete value.y;
			});

			assert.deepEqual(log, [1, true, ['x', 'y'], undefined, false, ['y'], ['y']]);
			assert.deepEqual(key_changes, [['x', 'y'], []]);
		};
	});

	test('deleting a key absent from both views preserves cached keys in a teardown', () => {
		const value = proxy<{ x?: number }>({});
		const keys = derived(() => Reflect.ownKeys(value));
		const trigger = state(false);

		render_effect(() => {
			if (!$.get(trigger)) {
				const before = $.get(keys);
				return () => {
					delete value.x;
					assert.strictEqual($.get(keys), before);
				};
			}
		});

		return () => {
			flushSync(() => {
				value.x = 1;
				delete value.x;
				set(trigger, true);
			});
		};
	});

	test('a teardown deletes a proxy property that the same flush assigned', () => {
		const value = proxy<{ x?: number }>({});
		void value.x;

		return () => {
			const destroy = effect_root(() => () => {
				delete value.x;
			});

			value.x = 1;
			destroy();
			flushSync();

			assert.equal(Object.hasOwn(value, 'x'), false);
		};
	});

	test('proxy version state does not trigger self-dependency guard', () => {
		return () => {
			const s = proxy({ a: { b: 1 } });
			const d = derived(() => snapshot(s));

			assert.deepEqual($.get(d), s);
		};
	});

	test('set version state does not trigger self-dependency guard', () => {
		return () => {
			const set = new SvelteSet();
			const d = derived(() => set.has('test'));

			set.add('test');
			assert.equal($.get(d), true);
		};
	});

	test('deriveds read inside the root/branches are cleaned up', () => {
		return () => {
			const a = state(0);

			const destroy = effect_root(() => {
				const b = derived(() => $.get(a));
				$.get(b);
			});

			destroy();

			assert.deepEqual(a.reactions, null);
		};
	});

	test('deriveds containing effects work correctly', () => {
		return () => {
			let a = render_effect(() => {});
			let b = state(0);
			let c;
			let effects: Effect[] = [];

			const destroy = effect_root(() => {
				a = render_effect(() => {
					c = derived(() => {
						effects.push(
							effect(() => {
								$.get(b);
							})
						);
						$.get(b);
					});
					$.get(c);
				});
			});

			assert.equal(c!.effects?.length, 1);
			assert.equal(a.first, a.last);

			set(b, 1);

			flushSync();

			assert.equal(c!.effects?.length, 1);
			assert.equal(a.first, a.last);

			destroy();

			assert.equal(a.first, null);

			assert.equal(effects.length, 2);
			assert.equal((effects[0].f & DESTROYED) !== 0, true);
			assert.equal((effects[1].f & DESTROYED) !== 0, true);
		};
	});

	test("deriveds set after they are DIRTY doesn't get updated on get", () => {
		return () => {
			const a = state(0);
			const b = derived(() => $.get(a));

			set(b, 1);
			assert.equal($.get(b), 1);

			set(a, 2);
			assert.equal($.get(b), 2);
			set(b, 3);

			assert.equal($.get(b), 3);
		};
	});

	test("unowned deriveds set after they are DIRTY doesn't get updated on get", () => {
		return () => {
			const a = state(0);
			const b = derived(() => $.get(a));
			const c = derived(() => $.get(b));

			set(b, 1);
			assert.equal($.get(c), 1);

			set(a, 2);

			assert.equal($.get(b), 2);
			assert.equal($.get(c), 2);
		};
	});

	test('deriveds containing effects work correctly when used with untrack', () => {
		return () => {
			let a = render_effect(() => {});
			let b = state(0);
			let c;
			let effects: Effect[] = [];

			const destroy = effect_root(() => {
				a = render_effect(() => {
					c = derived(() => {
						$.untrack(() => {
							effects.push(
								effect(() => {
									$.get(b);
								})
							);
						});
						$.get(b);
					});
					$.get(c);
				});
			});

			assert.equal(c!.effects?.length, 1);
			assert.equal(a.first, a.last);

			set(b, 1);

			flushSync();

			assert.equal(c!.effects?.length, 1);
			assert.equal(a.first, a.last);

			destroy();

			assert.equal(a.first, null);

			assert.equal(effects.length, 2);
			assert.equal((effects[0].f & DESTROYED) !== 0, true);
			assert.equal((effects[1].f & DESTROYED) !== 0, true);
		};
	});

	test('bigint states update correctly', () => {
		return () => {
			const count = state(0n);

			assert.doesNotThrow(() => update(count));
			assert.equal($.get(count), 1n);
			assert.doesNotThrow(() => update(count, -1));
			assert.equal($.get(count), 0n);

			assert.doesNotThrow(() => update_pre(count));
			assert.equal($.get(count), 1n);
			assert.doesNotThrow(() => update_pre(count, -1));
			assert.equal($.get(count), 0n);
		};
	});

	test('unowned deriveds correctly re-attach to their source', () => {
		const log: any[] = [];

		return () => {
			const a = state(0);
			const b = state(0);
			const c = derived(() => {
				$.get(a);
				return $.get(b);
			});

			$.get(c);

			set(a, 1);

			const destroy = effect_root(() => {
				render_effect(() => {
					log.push($.get(c));
				});
			});

			assert.deepEqual(log, [0]);

			set(b, 1);

			flushSync();

			assert.deepEqual(log, [0, 1]);

			destroy();
		};
	});

	test('unowned deriveds correctly update', () => {
		const log: any[] = [];

		return () => {
			const a = state(0);
			const b = state(0);
			const c = derived(() => {
				return $.get(a);
			});
			const d = derived(() => {
				return $.get(b);
			});

			const destroy = effect_root(() => {
				const e = derived(() => {
					return $.get(c) === 1 && $.get(d) === 1;
				});
				render_effect(() => {
					log.push($.get(e));
				});
			});

			assert.deepEqual(log, [false]);

			set(a, 1);
			set(b, 1);

			flushSync();

			assert.deepEqual(log, [false, true]);

			set(b, 9);

			flushSync();

			assert.deepEqual(log, [false, true, false]);

			destroy();
		};
	});

	test('derived whose original parent effect has been destroyed no longer updates', () => {
		return () => {
			const warn = console.warn;
			const warnings: string[] = [];
			console.warn = (...args) => warnings.push(...args);

			let count: Source<number>;
			let double: Derived<number>;
			const destroy = effect_root(() => {
				render_effect(() => {
					count = state(0);
					double = derived(() => $.get(count) * 2);
				});
			});

			flushSync();
			assert.equal($.get(double!), 0);
			flushSync();

			set(count!, 1);
			flushSync();
			assert.equal($.get(double!), 2);

			destroy();

			assert.equal($.get(double!), 2);
			assert.equal(warnings.length, 0); // value is unchanged, no warning yet

			set(count!, 2);
			flushSync();
			assert.equal($.get(double!), 2);
			assert.ok(warnings.some((str) => str.includes('derived_inert')));

			console.warn = warn;
		};
	});

	test('derived when connected should add new dependency to its reaction even when read outside effect', () => {
		let count_a = state(0);
		let count_b = state(0);
		let which = state(true);
		let double = derived(() => ($.get(which) ? $.get(count_a) * 2 : $.get(count_b) * 2));

		render_effect(() => {
			$.get(double);
		});

		return () => {
			flushSync();
			assert.equal($.get(double!), 0);

			set(which, false);
			$.get(double); // read before render effect has a chance to rerun
			flushSync();
			assert.equal($.get(double!), 0);

			set(count_b, 1);
			flushSync();
			assert.equal($.get(double!), 2);
		};
	});

	test('$effect.root inside deriveds stay alive independently', () => {
		const log: any[] = [];
		const c = state(0);
		const cleanup: any[] = [];
		const inner_states: any[] = [];

		const d = derived(() => {
			const destroy = effect_root(() => {
				const x = state(0);
				inner_states.push(x);

				effect(() => {
					log.push('inner ' + $.get(x));
					return () => {
						log.push('inner destroyed');
					};
				});
			});

			cleanup.push(destroy);

			return $.get(c);
		});

		return () => {
			log.push($.get(d));
			flushSync();

			assert.deepEqual(log, [0, 'inner 0']);
			log.length = 0;

			set(inner_states[0], 1);
			flushSync();

			assert.deepEqual(log, ['inner destroyed', 'inner 1']);
			log.length = 0;

			set(c, 1);
			log.push($.get(d));
			flushSync();

			assert.deepEqual(log, [1, 'inner 0']);
			log.length = 0;

			cleanup.forEach((fn) => fn());
			flushSync();

			assert.deepEqual(log, ['inner destroyed', 'inner destroyed']);
		};
	});

	// https://github.com/sveltejs/svelte/issues/19227
	test('deriveds read in the reaction that created them do not retain their sources', () => {
		return () => {
			const long_lived = state(1);
			const long_lived_derived = user_derived(() => $.get(long_lived) + 1);
			const destroy = effect_root(() => {
				const component_derived = user_derived(() => $.get(long_lived_derived) + 1);
				render_effect(() => {
					const local = user_derived(() => $.get(component_derived) + 1);
					assert.equal($.get(local), 4);
				});
			});

			flushSync();
			destroy();
			flushSync();
			assert.equal(long_lived.reactions, null);
			assert.equal(long_lived_derived.reactions, null);
		};
	});

	test('same-reaction derived reads stay fresh and can later connect to a tracked reader', () => {
		return () => {
			const source = state(1);
			let local!: Derived<number>;
			const log: number[] = [];
			const destroy_owner = effect_root(() => {
				render_effect(() => {
					local = user_derived(() => $.get(source) + 1);
					log.push($.get(local), $.get(local));
				});
			});

			assert.equal(source.reactions, null);
			assert.equal(local.f & CONNECTED, 0);
			flushSync(() => set(source, 2));
			assert.deepEqual(log, [2, 2]);
			assert.equal($.get(local), 3);
			assert.equal(source.reactions, null);

			const destroy_reader = effect_root(() => {
				render_effect(() => {
					log.push($.get(local));
				});
			});

			flushSync(() => set(source, 3));
			assert.deepEqual(log, [2, 2, 3, 4]);
			assert.equal(source.reactions?.length, 1);
			destroy_reader();
			assert.equal(source.reactions, null);
			destroy_owner();
		};
	});

	test('a read in a restored destroyed effect context does not connect deriveds', () => {
		return () => {
			const source = state(1);
			const value = derived(() => $.get(source) + 1);
			const trigger = state(0);
			let restore!: ReturnType<typeof capture>;
			const destroy = effect_root(() => {
				render_effect(() => {
					$.get(trigger);
					restore = capture();
				});
			});

			destroy();
			// Model an async continuation resuming after its effect was destroyed.
			restore(null);
			try {
				assert.equal($.get(value), 2);
			} finally {
				unset_context(false);
			}

			assert.equal(source.reactions, null);
			assert.equal(value.reactions, null);
			assert.equal(value.f & CONNECTED, 0);
		};
	});

	test('derived read in an untracked context should not leak in deps reactions', () => {
		return () => {
			let s = state('hello');
			let a = derived(() => $.get(s));
			let b = derived(() => $.get(a));

			let destroy = effect_root(() => {
				$.get(b);
			});

			destroy();

			// a was spuriously added to s.reactions
			// even though the entire derived chain was read in an untracked context
			assert.equal(s.reactions, null);
		};
	});

	test('untracked derived reads inside effects do not reconnect disconnected dependencies', () => {
		return () => {
			const source = state({ n: 1, items: [1] });
			const data = derived(() => $.get(source));
			const items = derived(() => $.get(data).items);
			const count = derived(() => Math.max(1, $.get(items).length));
			const snapshot = derived(() => ({ n: $.get(data).n, count: $.get(count) }));
			const show = state(true);
			const trigger = state(0);
			let rendered = -1;
			let seen: { n: number; count: number } | undefined;

			const destroy = effect_root(() => {
				render_effect(() => {
					if ($.get(show)) {
						render_effect(() => {
							rendered = $.get(snapshot).count;
						});
					}
				});

				render_effect(() => {
					$.get(trigger);
					seen = $.untrack(() => $.get(snapshot));
				});
			});

			flushSync();
			assert.equal(rendered, 1);

			flushSync(() => set(show, false));
			assert.equal(source.reactions, null);

			flushSync(() => set(source, { n: 2, items: [1, 2] }));
			flushSync(() => set(trigger, 1));

			assert.deepEqual(seen, { n: 2, count: 2 });
			assert.equal(source.reactions, null);
			assert.equal(items.reactions, null);
			assert.equal(count.reactions, null);
			assert.equal(items.f & CONNECTED, 0);
			assert.equal(count.f & CONNECTED, 0);

			flushSync(() => set(show, true));
			assert.equal(rendered, 2);
			assert.equal(source.reactions?.length, 1);

			flushSync(() => set(source, { n: 3, items: [1] }));
			assert.equal(rendered, 1);

			destroy();
			flushSync();
			assert.equal(source.reactions, null);
		};
	});

	test('reconnecting deriveds does not duplicate subscriptions', () => {
		const enabled = state(false);
		const shared = state(1);
		let value!: Derived<number>;

		const destroy_owner = effect_root(() => {
			value = derived(() => ($.get(enabled) ? $.get(shared) : 0));
			$.untrack(() => $.get(value));
		});

		const nested_enabled = state(false);
		const nested_shared = state(1);
		let inner!: Derived<number>;
		let outer!: Derived<number>;

		const destroy_nested_owner = effect_root(() => {
			inner = derived(() => ($.get(nested_enabled) ? $.get(nested_shared) : 0));
			outer = derived(() => $.get(inner));
			$.untrack(() => $.get(outer));
		});

		return () => {
			flushSync(() => set(enabled, true));
			const destroy_reader = effect_root(() => {
				render_effect(() => {
					$.get(value);
				});
			});

			const enabled_subscriptions = enabled.reactions?.length;
			const shared_subscriptions = shared.reactions?.length;
			const enabled_reaction = enabled.reactions?.[0];
			const shared_reaction = shared.reactions?.[0];

			destroy_reader();
			destroy_owner();

			assert.equal(enabled_subscriptions, 1);
			assert.equal(shared_subscriptions, 1);
			assert.equal(enabled_reaction, shared_reaction);
			assert.equal(enabled.reactions, null);
			assert.equal(shared.reactions, null);

			flushSync(() => set(nested_enabled, true));
			const destroy_nested_reader = effect_root(() => {
				render_effect(() => {
					$.get(outer);
				});
			});

			const nested_enabled_subscriptions = nested_enabled.reactions?.length;
			const nested_shared_subscriptions = nested_shared.reactions?.length;
			const nested_enabled_reaction = nested_enabled.reactions?.[0] as Derived<number> | undefined;
			const nested_shared_reaction = nested_shared.reactions?.[0];
			const inner_subscriptions = nested_enabled_reaction?.reactions?.length;

			destroy_nested_reader();
			destroy_nested_owner();

			assert.equal(nested_enabled_subscriptions, 1);
			assert.equal(nested_shared_subscriptions, 1);
			assert.equal(inner_subscriptions, 1);
			assert.equal(nested_enabled_reaction, nested_shared_reaction);
			assert.equal(nested_enabled.reactions, null);
			assert.equal(nested_shared.reactions, null);
			assert.equal(nested_enabled_reaction?.reactions, null);
		};
	});

	// https://github.com/sveltejs/svelte/issues/18414
	test('a reaction that throws after first-reading a fresh derived does not leak it', () => {
		const src = state(0);
		const pane = derived(() => $.get(src));
		const base = derived(() => $.get(pane) + ':base');
		const extra = derived(() => $.get(pane) + ':extra');
		const flag = state(false);

		const destroy = effect_root(() => {
			render_effect(() => {
				if ($.get(flag)) {
					$.get(extra);
					throw new Error('render boom');
				} else {
					$.get(base);
				}
			});
		});

		return () => {
			try {
				flushSync(() => set(flag, true));
			} catch {}

			destroy();

			assert.equal(src.reactions, null);
		};
	});

	test('a derived that throws on its first run re-runs when its dependencies change', () => {
		const s = state(0);
		const fn = () => {
			if ($.get(s) === 0) throw new Error('boom');
			return $.get(s);
		};
		const owned = derived(fn);
		const previous_effect = $.active_effect;
		$.set_active_effect(null);
		const unowned = derived(fn);
		$.set_active_effect(previous_effect);
		const log: any[] = [];

		const destroy = effect_root(() => {
			render_effect(() => {
				for (const d of [owned, unowned]) {
					try {
						log.push($.get(d));
					} catch {
						log.push('error');
					}
				}
			});
		});

		return () => {
			assert.notEqual(owned.parent, null);
			assert.equal(unowned.parent, null);

			flushSync();
			assert.deepEqual(log, ['error', 'error']);

			flushSync(() => set(s, 1));
			assert.deepEqual(log, ['error', 'error', 1, 1]);

			destroy();
			assert.equal(s.reactions, null);
		};
	});

	// https://github.com/sveltejs/svelte/issues/16814
	it('does not treat values created for inactive reactions as current', () => {
		push({}, true);

		const trigger = state(false);
		const value = state(0);
		const log: number[] = [];
		let inactive_reaction: Effect;

		const destroy = effect_root(() => {
			render_effect(() => {
				$.get(trigger);
				inactive_reaction = $.active_reaction as Effect;
			});

			render_effect(() => {
				$.get(trigger);

				const reaction = $.active_reaction;
				$.set_active_reaction(inactive_reaction);
				$.push_reaction_value(value);
				$.set_active_reaction(reaction);

				log.push($.get(value));
			});
		});

		try {
			flushSync();
			flushSync(() => set(trigger, true));
			flushSync(() => set(value, 1));

			assert.deepEqual(log, [0, 0, 1]);
		} finally {
			destroy();
			pop();
		}
	});

	for (const async of [false, true]) {
		for (const pre of [false, true]) {
			test(`prunes obsolete global derived edges with a writing ${pre ? 'pre' : 'user'} effect (async: ${async})`, () => {
				if (async) enable_async_mode_flag();
				const host = proxy({ data: { items: [0] } });
				const writes = state(0);
				const first = derived(() => host.data.items[0]);
				let value = -1;
				(pre ? user_pre_effect : effect)(() => {
					host.data;
					$.untrack(() => update(writes));
				});
				effect(() => {
					value = $.get(first);
				});

				return () => {
					try {
						for (let i = 1; i <= 5; i++) {
							host.data = { items: [i] };
							flushSync();
							assert.equal(value, i);
							assert.equal(first.deps?.length, 3);
							// The latest global run and the previous run kept by the writing batch.
							assert.isAtMost(first.edges?.length ?? 0, 5);
						}
					} finally {
						if (async) disable_async_mode_flag();
					}
				};
			});
		}
	}

	it('retains derived edges needed by forks while pruning obsolete global reads', () => {
		enable_async_mode_flag();
		push({}, true);
		const index = state(0);
		const trigger = state(0);
		const items = Array.from({ length: 6 }, (_, i) => state(i));
		const first = derived(() => $.get(items[$.get(index)]));
		const log: number[] = [];
		const destroy = effect_root(() => {
			block(() => {
				$.get(trigger);
				log.push($.get(first));
			});
		});
		pop();
		flushSync();
		const pending = fork(() => set(trigger, 1));
		flushSync(() => set(index, 1));
		const later = fork(() => set(trigger, 2));

		try {
			for (let i = 2; i < items.length; i++) {
				flushSync(() => set(index, i));
				assert.include(items[0].reactions ?? [], first);
				assert.include(items[1].reactions ?? [], first);
				assert.include(items[i].reactions ?? [], first);
				assert.isAtMost(first.edges?.length ?? 0, 4);
				for (let j = 2; j < i; j++) assert.equal(items[j].reactions, null);
			}
			assert.equal(log.at(-1), 5);
			later.discard();
			flushSync(() => set(index, 4));
			assert.include(items[0].reactions ?? [], first);
			assert.equal(items[1].reactions, null);
			assert.equal(items[5].reactions, null);

			pending.discard();
			flushSync(() => set(index, 3));
			assert.equal(items[0].reactions, null);
			assert.equal(items[4].reactions, null);
			assert.include(items[3].reactions ?? [], first);
			assert.equal(log.at(-1), 3);
		} finally {
			later.discard();
			pending.discard();
			destroy();
			flushSync();
			disable_async_mode_flag();
		}
	});

	it('prunes the edges of a block effect once the batches that ran it commit', () => {
		enable_async_mode_flag();
		push({}, true);

		const index = state(0);
		const items = [state(0), state(1), state(2), state(3)];

		const destroy = effect_root(() => {
			block(() => {
				$.get(items[$.get(index)]);
			});
		});

		pop();

		try {
			flushSync();
			for (let i = 1; i < items.length; i++) flushSync(() => set(index, i));

			assert.deepEqual(
				items.map((item) => item.reactions !== null),
				[false, false, false, true]
			);
			assert.notEqual(index.reactions, null);
		} finally {
			destroy();
			flushSync();
			disable_async_mode_flag();
		}
	});

	it('prunes the edges of a block effect that only a discarded batch needed', () => {
		enable_async_mode_flag();
		push({}, true);

		const index = state(0);
		const items = [state(0), state(1)];

		const destroy = effect_root(() => {
			block(() => {
				$.get(items[$.get(index)]);
			});
		});

		pop();
		flushSync();

		const pending = fork(() => set(index, 1));

		try {
			// the fork's run of the block read `items[1]`
			assert.notEqual(items[1].reactions, null);

			pending.discard();
			assert.equal(items[1].reactions, null);
			assert.notEqual(items[0].reactions, null);
			assert.notEqual(index.reactions, null);
		} finally {
			pending.discard();
			destroy();
			flushSync();
			disable_async_mode_flag();
		}
	});

	it.each(['effect', 'derived'])('collects eager %s after destruction', async (kind) => {
		setFlagsFromString('--expose-gc');
		const gc = runInNewContext('gc') as () => void;
		setFlagsFromString('--no-expose-gc');

		const external = state(1);

		function create() {
			const payload = { value: 1 };
			const ref = new WeakRef(payload);
			const destroy = effect_root(() => {
				const fn = () => eager(() => $.get(external) + payload.value);
				if (kind === 'derived') {
					const d = derived(fn);
					render_effect(() => {
						$.get(d);
					});
				} else {
					render_effect(() => {
						fn();
					});
				}
			});
			destroy();
			return ref;
		}

		const ref = create();
		assert.equal(external.reactions, null);
		// Release dev-mode debugging references to the previous batch.
		flushSync(() => effect_root(noop)());
		// WeakRef targets are kept alive until the end of the current job.
		await new Promise((resolve) => setTimeout(resolve, 0));
		gc();
		assert.equal(ref.deref(), undefined);
	});

	test('multiple eager reads share a version, survive reordered deps, and stop on destruction', () => {
		const a = state(0);
		const b = state(10);
		const trigger = state(0);
		const extra = state(100);
		const log: number[] = [];
		let sum!: Derived<number>;

		const destroy = effect_root(() => {
			sum = derived(() => {
				const t = $.get(trigger);
				if (t > 0) $.get(extra);
				return eager(() => $.get(a)) + eager(() => $.get(b));
			});
			render_effect(() => {
				log.push($.get(sum));
			});
		});

		return () => {
			assert.deepEqual(log, [10]);
			// trigger + single shared eager version
			assert.equal(sum.deps?.length, 2);

			flushSync(() => {
				set(a, 1);
				set(trigger, 1);
			});
			// trigger + extra + single shared eager version (reused despite reordered deps)
			assert.equal(sum.deps?.length, 3);

			flushSync(() => set(b, 20));
			assert.equal($.get(sum), 21);
			assert.deepEqual(log, [10, 11, 21]);

			// Destroy while an eager version update is still queued.
			set(a, 2);
			destroy();
			flushSync();
			assert.deepEqual(log, [10, 11, 21]);
			assert.equal(sum.v, 21);
			assert.equal(a.reactions, null);
			assert.equal(b.reactions, null);
		};
	});

	test('flushing eager updates during an effect does not leak version into unrelated reaction', () => {
		const a = state(0);
		const trigger = state(0);
		const eager_log: number[] = [];
		const other_log: number[] = [];

		const destroy = effect_root(() => {
			render_effect(() => {
				eager_log.push(eager(() => $.get(a)));
			});

			effect(() => {
				const t = $.get(trigger);
				other_log.push(t);
				if (t === 1) {
					set(a, 1);
					flushSync();
				}
			});
		});

		return () => {
			flushSync();
			assert.deepEqual(eager_log, [0]);
			assert.deepEqual(other_log, [0]);

			flushSync(() => set(trigger, 1));
			assert.deepEqual(eager_log, [0, 1]);
			assert.deepEqual(other_log, [0, 1]);

			// Subsequent eager updates must not re-trigger the unrelated effect.
			flushSync(() => set(a, 2));
			assert.deepEqual(eager_log, [0, 1, 2]);
			assert.deepEqual(other_log, [0, 1]);

			destroy();
		};
	});

	it('state proxy membership uses fork-local values', () => {
		enable_async_mode_flag();
		push({}, true);

		const object = proxy<{ x?: number }>({});
		const destroy = effect_root(() => {
			render_effect(() => {
				void ('x' in object);
			});
		});

		pop();

		try {
			flushSync();

			fork(() => {
				object.x = 1;
				assert.equal('x' in object, true);
				assert.deepEqual(Object.keys(object), ['x']);
			}).discard();

			assert.equal('x' in object, false);
			assert.deepEqual(Object.keys(object), []);
		} finally {
			destroy();
			flushSync();
			disable_async_mode_flag();
		}
	});

	it('state proxy teardowns during a flush see the structure from before it', () => {
		enable_async_mode_flag();
		push({}, true);

		const object = proxy<Record<string, number>>({ z: 1 });
		object.y = 1;
		const log: unknown[] = [];

		const destroy = effect_root(() => {
			render_effect(() => {
				void ('x' in object);
			});

			render_effect(() => {
				void object.y;

				return () => {
					log.push('teardown', 'x' in object, 'y' in object, 'z' in object, Object.keys(object));
				};
			});
		});

		pop();

		try {
			flushSync();

			flushSync(() => {
				object.x = 1;
				delete object.y;
				delete object.z;
			});

			assert.deepEqual(log, ['teardown', false, true, true, ['z', 'y']]);
			assert.equal('x' in object, true);
			assert.equal('y' in object, false);
			assert.equal('z' in object, false);
			assert.deepEqual(Object.keys(object), ['x']);
		} finally {
			destroy();
			flushSync();
			disable_async_mode_flag();
		}
	});

	it('writing back the original value after a discarded fork does not spuriously rerun effects', () => {
		enable_async_mode_flag();
		push({}, true);

		const object = proxy({ x: 1 });
		fork(() => {
			object.x = 2;
		}).discard();

		let runs = 0;
		const destroy = effect_root(() => {
			render_effect(() => {
				void object.x;
				runs += 1;
			});
		});

		pop();

		try {
			flushSync();
			assert.equal(runs, 1);

			flushSync(() => {
				object.x = 1;
			});
			assert.equal(runs, 1);
		} finally {
			destroy();
			flushSync();
			disable_async_mode_flag();
		}
	});

	it('keeps running nested $effect.root (with sibling roots and nested branches) detached mid-traversal', () => {
		push({}, true);

		const a = source(0);
		const b = source(0);
		const c = source(0);
		let made = 0;
		const log: string[] = [];
		const cleanups: Array<() => void> = [];

		const destroy = effect_root(() => {
			user_pre_effect(() => {
				if ($.get(a) >= made) {
					made++;
					const first = made === 1;

					cleanups.push(
						effect_root(() => {
							branch(() => {
								user_pre_effect(() => {
									if (first) {
										log.push(`r1:${$.get(b)}`);
									}
								});
							});
						})
					);

					cleanups.push(
						effect_root(() => {
							user_pre_effect(() => {
								if (first) {
									log.push(`r2:${$.get(c)}`);
								}
							});
						})
					);
				}
			});
		});

		pop();

		try {
			flushSync();
			assert.deepEqual(log, ['r1:0', 'r2:0']);

			// Detach both sibling roots in the same flush their inner effects invalidate
			flushSync(() => {
				set(a, 1);
				set(b, 1);
				set(c, 1);
			});
			assert.deepEqual(log, ['r1:0', 'r2:0', 'r1:1', 'r2:1']);

			// Subsequent updates to each detached root keep working independently
			flushSync(() => set(b, 2));
			flushSync(() => set(c, 2));
			assert.deepEqual(log, ['r1:0', 'r2:0', 'r1:1', 'r2:1', 'r1:2', 'r2:2']);
		} finally {
			destroy();
			for (const fn of cleanups) fn();
			flushSync();
		}
	});

	it('error in one root does not leak traversal markers onto sibling roots', () => {
		push({}, true);

		const trigger = source(0);
		const other = source(0);
		const log: number[] = [];

		const destroy1 = effect_root(() => {
			render_effect(() => {
				if ($.get(trigger) === 1) {
					throw new Error('boom');
				}
			});
		});

		const destroy2 = effect_root(() => {
			branch(() => {
				render_effect(() => {
					log.push($.get(trigger) + $.get(other));
				});
			});
		});

		pop();

		try {
			flushSync();
			assert.deepEqual(log, [0]);

			assert.throws(() => {
				flushSync(() => {
					set(trigger, 1);
				});
			}, /boom/);

			// Root 2 must still be traversable on subsequent updates
			flushSync(() => {
				set(trigger, 2);
				set(other, 10);
			});
			assert.deepEqual(log, [0, 12]);
		} finally {
			destroy1();
			destroy2();
			flushSync();
		}
	});

	it('error in a later root does not strand DIRTY user effects collected from an earlier root', () => {
		push({}, true);

		const x = source(0);
		const trigger = source(0);
		const log: number[] = [];

		const destroy1 = effect_root(() => {
			user_effect(() => {
				log.push($.get(x));
			});
		});

		const destroy2 = effect_root(() => {
			render_effect(() => {
				if ($.get(trigger) === 1) {
					throw new Error('boom');
				}
			});
		});

		pop();

		try {
			flushSync();
			assert.deepEqual(log, [0]);

			assert.throws(() => {
				flushSync(() => {
					set(x, 1);
					set(trigger, 1);
				});
			}, /boom/);

			// Root 1's user effect must not be stuck DIRTY after root 2 threw
			flushSync(() => {
				set(x, 2);
			});
			assert.deepEqual(log, [0, 2]);
		} finally {
			destroy1();
			destroy2();
			flushSync();
		}
	});

	it('error in a later root does not strand DIRTY render effects collected from an earlier root in async mode', () => {
		enable_async_mode_flag();
		push({}, true);

		const x = source(0);
		const trigger = source(0);
		const log: number[] = [];

		const destroy1 = effect_root(() => {
			render_effect(() => {
				log.push($.get(x));
			});
		});

		const destroy2 = effect_root(() => {
			block(() => {
				if ($.get(trigger) === 1) {
					throw new Error('boom');
				}
			});
		});

		pop();

		try {
			flushSync();
			assert.deepEqual(log, [0]);

			assert.throws(() => {
				flushSync(() => {
					set(x, 1);
					set(trigger, 1);
				});
			}, /boom/);

			// Root 1's render effect must not be stuck DIRTY after root 2 threw
			flushSync(() => {
				set(x, 2);
			});
			assert.deepEqual(log, [0, 2]);
		} finally {
			destroy1();
			destroy2();
			flushSync();
			disable_async_mode_flag();
		}
	});

	it('error after scheduling an effect in another root does not strand that effect as DIRTY', () => {
		push({}, true);

		const trigger = source(0);
		const via_set = source(0);
		const via_internal = source(0);
		const log: string[] = [];

		const destroy1 = effect_root(() => {
			render_effect(() => {
				if ($.get(trigger) === 1) {
					set(via_set, 1);
					internal_set(via_internal, 1);
					throw new Error('boom');
				}
			});
		});

		const destroy2 = effect_root(() => {
			render_effect(() => {
				log.push(`s:${$.get(via_set)}`);
			});
			render_effect(() => {
				log.push(`i:${$.get(via_internal)}`);
			});
		});

		pop();

		try {
			flushSync();
			assert.deepEqual(log, ['s:0', 'i:0']);

			assert.throws(() => {
				flushSync(() => {
					set(trigger, 1);
				});
			}, /boom/);

			// Root 2's effects were marked DIRTY during root 1's traversal before the throw
			flushSync(() => {
				set(via_set, 2);
				set(via_internal, 2);
			});
			assert.deepEqual(log, ['s:0', 'i:0', 's:2', 'i:2']);
		} finally {
			destroy1();
			destroy2();
			flushSync();
		}
	});

	// TODO remove these two tests once non-async mode is removed and `flushSync` is a no-op during traversal
	it('re-entrant flushSync during traversal does not strand sibling updates under a shared branch', () => {
		push({}, true);

		const a = source(0);
		const b = source(0);
		const c = source(0);
		const log: string[] = [];

		const destroy = effect_root(() => {
			branch(() => {
				render_effect(() => {
					const val = $.get(a);
					log.push(`a:${val}`);
					if (val === 1) {
						flushSync(() => {
							set(c, 1);
						});
					}
				});
			});

			branch(() => {
				branch(() => {
					render_effect(() => {
						log.push(`b:${$.get(b)}`);
					});
				});

				branch(() => {
					render_effect(() => {
						log.push(`c:${$.get(c)}`);
					});
				});
			});
		});

		pop();

		try {
			flushSync();
			assert.deepEqual(log, ['a:0', 'b:0', 'c:0']);

			flushSync(() => {
				set(a, 1);
				set(b, 1);
			});
			assert.deepEqual(log, ['a:0', 'b:0', 'c:0', 'a:1', 'c:1', 'b:1']);

			// Subsequent writes to `b` must continue scheduling normally
			flushSync(() => {
				set(b, 2);
			});
			assert.deepEqual(log, ['a:0', 'b:0', 'c:0', 'a:1', 'c:1', 'b:1', 'b:2']);
		} finally {
			destroy();
			flushSync();
		}
	});

	it('re-entrant flushSync detaching a root marked for the outer traversal still runs its pending work', () => {
		push({}, true);

		const trigger = source(0);
		const parent = source(0);
		const child = source(0);
		let created = false;
		const log: number[] = [];
		let destroy_inner: (() => void) | undefined;

		const destroy = effect_root(() => {
			user_pre_effect(() => {
				if ($.get(trigger) === 1) {
					flushSync(() => {
						set(parent, 1);
					});
				}
			});

			user_pre_effect(() => {
				$.get(parent);

				if (!created) {
					created = true;
					destroy_inner = effect_root(() => {
						user_pre_effect(() => {
							log.push($.get(child));
						});
					});
				}
			});
		});

		pop();

		try {
			flushSync();
			assert.deepEqual(log, [0]);

			flushSync(() => {
				set(trigger, 1);
				set(child, 1);
			});
			assert.deepEqual(log, [0, 1]);

			flushSync(() => {
				set(child, 2);
			});
			assert.deepEqual(log, [0, 1, 2]);
		} finally {
			destroy();
			destroy_inner?.();
			flushSync();
		}
	});

	for (const async of [false, true]) {
		test(`tracks signals created inside untrack when read outside untrack (async: ${async})`, () => {
			if (async) enable_async_mode_flag();

			let cached_state: Source<number> | undefined;
			let cached_derived: Derived<number> | undefined;
			const multiplier = state(1);

			const derived_from_state = derived(() => {
				$.untrack(() => {
					cached_state ??= state(10);
				});
				return $.get(cached_state!);
			});

			const derived_from_derived = derived(() => {
				$.untrack(() => {
					cached_derived ??= user_derived(() => $.get(multiplier) * 2);
				});
				return $.get(cached_derived!);
			});

			let effect_state: Source<number> | undefined;
			const state_log: number[] = [];
			const derived_log: number[] = [];
			const effect_log: number[] = [];

			render_effect(() => {
				state_log.push($.get(derived_from_state));
			});

			render_effect(() => {
				derived_log.push($.get(derived_from_derived));
			});

			render_effect(() => {
				$.untrack(() => {
					effect_state ??= state(100);
				});
				effect_log.push($.get(effect_state!));
			});

			return () => {
				try {
					flushSync();
					assert.deepEqual(state_log, [10]);
					assert.deepEqual(derived_log, [2]);
					assert.deepEqual(effect_log, [100]);

					flushSync(() => {
						set(cached_state!, 20);
						set(multiplier, 3);
						set(effect_state!, 200);
					});

					assert.deepEqual(state_log, [10, 20]);
					assert.deepEqual(derived_log, [2, 6]);
					assert.deepEqual(effect_log, [100, 200]);
				} finally {
					if (async) disable_async_mode_flag();
				}
			};
		});

		test(`allows mutating local state created inside untrack within the same reaction (async: ${async})`, () => {
			if (async) enable_async_mode_flag();

			let effect_runs = 0;
			const local_derived = derived(() => {
				let local: Source<number>;
				$.untrack(() => {
					local = state(1);
				});
				set(local!, 2);
				return $.get(local!);
			});

			const derived_log: number[] = [];

			render_effect(() => {
				derived_log.push($.get(local_derived));
			});

			if (!async) {
				render_effect(() => {
					effect_runs++;
					let local: Source<number>;
					$.untrack(() => {
						local = state(10);
					});
					$.get(local!);
					set(local!, 20);
				});
			}

			return () => {
				try {
					flushSync();
					assert.deepEqual(derived_log, [2]);
					if (!async) {
						assert.equal(effect_runs, 1);
					}
				} finally {
					if (async) disable_async_mode_flag();
				}
			};
		});

		test(`tracks lazy proxy sources created inside untrack when read outside untrack (async: ${async})`, () => {
			if (async) enable_async_mode_flag();

			let cached_obj:
				| { current?: string; nested: { value: number }; extra?: { count: number } }
				| undefined;
			let cached_arr: number[] | undefined;
			let cached_in: { flag?: number } | undefined;
			let effect_obj: { current: number } | undefined;

			const derived_prop = derived(() => {
				$.untrack(() => {
					cached_obj ??= proxy({ current: undefined as string | undefined, nested: { value: 1 } });
				});
				return `${cached_obj!.current ?? 'none'}:${cached_obj!.nested.value}`;
			});

			const derived_arr = derived(() => {
				$.untrack(() => {
					cached_arr ??= proxy([10]);
				});
				return cached_arr![0];
			});

			const derived_in = derived(() => {
				$.untrack(() => {
					cached_in ??= proxy({});
				});
				return 'flag' in cached_in!;
			});

			const prop_log: string[] = [];
			const arr_log: number[] = [];
			const in_log: boolean[] = [];
			const effect_log: number[] = [];

			render_effect(() => {
				prop_log.push($.get(derived_prop));
			});

			render_effect(() => {
				arr_log.push($.get(derived_arr));
			});

			render_effect(() => {
				in_log.push($.get(derived_in));
			});

			render_effect(() => {
				$.untrack(() => {
					effect_obj ??= proxy({ current: 1 });
				});
				effect_log.push(effect_obj!.current);
			});

			return () => {
				try {
					flushSync();
					assert.deepEqual(prop_log, ['none:1']);
					assert.deepEqual(arr_log, [10]);
					assert.deepEqual(in_log, [false]);
					assert.deepEqual(effect_log, [1]);

					flushSync(() => {
						cached_obj!.current = 'ready';
						cached_obj!.nested.value = 2;
						cached_arr![0] = 20;
						cached_in!.flag = 1;
						effect_obj!.current = 2;
					});

					assert.deepEqual(prop_log, ['none:1', 'ready:2']);
					assert.deepEqual(arr_log, [10, 20]);
					assert.deepEqual(in_log, [false, true]);
					assert.deepEqual(effect_log, [1, 2]);
				} finally {
					if (async) disable_async_mode_flag();
				}
			};
		});

		test(`allows mutating proxy state created inside untrack within the same reaction (async: ${async})`, () => {
			if (async) enable_async_mode_flag();

			let cached_obj: { count: number; extra?: { value: number } } | undefined;
			let effect_runs = 0;

			const local_derived = derived(() => {
				$.untrack(() => {
					cached_obj ??= proxy({ count: 1 });
				});
				if (!cached_obj!.extra) {
					cached_obj!.count = 2;
					cached_obj!.extra = { value: 10 };
				}
				return cached_obj!.count + cached_obj!.extra.value;
			});

			const derived_log: number[] = [];

			render_effect(() => {
				derived_log.push($.get(local_derived));
			});

			if (!async) {
				render_effect(() => {
					effect_runs++;
					let local: { count: number };
					$.untrack(() => {
						local = proxy({ count: 1 });
					});
					void local!.count;
					local!.count = 2;
				});
			}

			return () => {
				try {
					flushSync();
					assert.deepEqual(derived_log, [12]);
					if (!async) {
						assert.equal(effect_runs, 1);
					}

					flushSync(() => {
						cached_obj!.extra!.value = 20;
					});
					assert.deepEqual(derived_log, [12, 22]);
				} finally {
					if (async) disable_async_mode_flag();
				}
			};
		});
	}
});
