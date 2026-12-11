import { afterEach, beforeEach, assert, it, vi } from 'vitest';
import { disable_async_mode_flag, enable_async_mode_flag } from '../../src/internal/flags';
import { queue_micro_task } from '../../src/internal/client/dom/task';
import {
	increment_pending,
	run,
	save,
	unsave,
	unset_context,
	wait
} from '../../src/internal/client/reactivity/async';
import { clear, current_batch, flushSync, fork } from '../../src/internal/client/reactivity/batch';
import { async_expression, derived } from '../../src/internal/client/reactivity/deriveds';
import {
	block,
	branch,
	effect,
	effect_root,
	render_effect,
	user_effect,
	user_pre_effect
} from '../../src/internal/client/reactivity/effects';
import { internal_set, set, state } from '../../src/internal/client/reactivity/sources';
import { get, untrack } from '../../src/internal/client/runtime';

const destroyers: Array<() => void> = [];
const warn = vi.fn();

beforeEach(() => {
	enable_async_mode_flag();
	warn.mockClear();
	vi.spyOn(console, 'warn').mockImplementation(warn);
});
afterEach(() => {
	try {
		unset_context();
		for (const destroy of destroyers.splice(0).reverse()) destroy();
		flushSync();
	} finally {
		disable_async_mode_flag();
		clear();
		vi.restoreAllMocks();
	}
});

function root(fn: () => void) {
	const destroy = effect_root(fn);
	destroyers.push(destroy);
	return destroy;
}

/** Both forms must leave tasks queued, but the callback must still run exactly once. */
function check_flush(blocked = true, fn = () => {}) {
	const log: string[] = [];
	const warning_count = warn.mock.calls.length;
	queue_micro_task(() => log.push('task'));
	flushSync();
	assert.deepEqual(log, blocked ? [] : ['task']);
	assert.equal(
		flushSync(() => {
			assert.lengthOf(warn.mock.calls, warning_count + (blocked ? 2 : 0));
			log.push('callback');
			fn();
			return 42;
		}),
		42
	);
	assert.deepEqual(log, blocked ? ['callback'] : ['task', 'callback']);
	assert.lengthOf(warn.mock.calls, warning_count + (blocked ? 2 : 0));
	for (const [message] of warn.mock.calls.slice(warning_count)) {
		assert.include(message, '[svelte] flush_sync_ignored');
		assert.include(message, 'Its callback will still run');
	}
	if (blocked) {
		assert.throws(() => fork(() => {}), /fork_timing/);
	}
	return log;
}

it('does not drain tasks directly inside a branch', () => {
	let log: string[] = [];
	root(() => {
		branch(() => {
			log = check_flush();
		});
	});
	assert.deepEqual(log, ['callback']);
	flushSync();
	assert.deepEqual(log, ['callback', 'task']);
});

it.each([
	['pre effect', user_pre_effect],
	['render effect', render_effect]
] as const)('does not drain tasks during initial and subsequent %s runs', (_, create_effect) => {
	const value = state(0);
	const logs: string[][] = [];
	root(() => {
		create_effect(() => {
			get(value);
			logs.push(check_flush());
		});
	});
	assert.deepEqual(logs, [['callback']]);
	flushSync();
	assert.deepEqual(logs, [['callback', 'task']]);
	flushSync(() => set(value, 1));
	assert.deepEqual(logs, [
		['callback', 'task'],
		['callback', 'task']
	]);
});

it('does not flush effects inside a nested root during initialization', () => {
	const log: string[] = [];
	root(() => {
		branch(() => {
			root(() => {
				user_effect(() => {
					log.push('init effect');
				});
				check_flush();
				log.push('after init flushSync');
			});
		});
	});
	assert.deepEqual(log, ['after init flushSync']);
	flushSync();
	assert.deepEqual(log, ['after init flushSync', 'init effect']);
});

it('does not flush rendering inside a nested root in a pre effect', () => {
	const count = state(0);
	const doubled = state(0);
	const log: string[] = [];
	let output = '';
	root(() => {
		branch(() => {
			user_pre_effect(() => {
				if (get(count) > 0) {
					effect_root(() => {
						check_flush(true, () => set(doubled, get(count) * 2));
					})();
					log.push(`in pre effect: ${output}`);
				}
			});
			render_effect(() => {
				output = `${get(count)}/${get(doubled)}`;
			});
		});
	});
	flushSync();
	assert.equal(output, '0/0');
	flushSync(() => set(count, 1));
	assert.deepEqual(log, ['in pre effect: 0/0']);
	assert.equal(output, '1/2');
});

it('does not flush rendering inside a nested root in a derived read', () => {
	const count = state(0);
	let derived_count!: ReturnType<typeof derived<number>>;
	let output = '';
	root(() => {
		branch(() => {
			derived_count = derived(() => {
				if (get(count) > 0) {
					effect_root(() => {
						check_flush();
					})();
				}
				return get(count);
			});
			render_effect(() => {
				output = String(get(count));
			});
		});
	});
	flushSync();
	assert.equal(output, '0');
	set(count, 1);
	assert.equal(get(derived_count), 1);
	assert.equal(output, '0');
	flushSync();
	assert.equal(output, '1');
});

it('does not drain tasks in a derived read inside an ordinary effect', () => {
	let log: string[] = [];
	root(() => {
		effect(() => {
			const value = derived(() => {
				log = check_flush();
				return 1;
			});
			assert.equal(get(value), 1);
		});
	});
	flushSync();
	assert.deepEqual(log, ['callback', 'task']);
});

it('does not drain tasks during block traversal', () => {
	const value = state(0);
	let log: string[] = [];
	root(() => {
		block(() => {
			if (get(value) === 1) log = check_flush();
		});
	});
	flushSync();
	flushSync(() => set(value, 1));
	assert.deepEqual(log, ['callback', 'task']);
});

it('does not drain tasks during effect cleanup', () => {
	let log: string[] = [];
	const destroy = root(() => {
		effect(() => () => {
			log = check_flush();
		});
	});
	flushSync();
	destroy();
	assert.deepEqual(log, ['callback']);
	flushSync();
	assert.deepEqual(log, ['callback', 'task']);
});

it('keeps flushSync writes isolated in a fork until commit', async () => {
	const value = state(0);
	const rendered: number[] = [];
	root(() => {
		render_effect(() => {
			rendered.push(get(value));
		});
	});
	flushSync();
	for (const commit of [false, true]) {
		const f = fork(() => {
			check_flush(true, () => set(value, 1));
			set(value, 2);
			assert.equal(get(value), 2);
			assert.deepEqual(rendered, [0]);
		});
		try {
			assert.equal(get(value), 0);
			assert.deepEqual(rendered, [0]);
			if (commit) await f.commit();
		} finally {
			f.discard();
		}
		assert.equal(get(value), commit ? 2 : 0);
		assert.deepEqual(rendered, commit ? [0, 2] : [0]);
	}
});

it.each(['branch', 'standalone root'])(
	'does not drain tasks in synchronous runner steps inside a %s',
	async (context) => {
		let blockers!: ReturnType<typeof run>;
		let checks = 0;
		const check = () => {
			check_flush();
			checks++;
		};
		const start = () => {
			blockers = run([check, check]);
		};
		root(() => {
			// Without a branch, only the active runner prevents flushing.
			if (context === 'branch') branch(start);
			else start();
		});
		await wait(blockers);
		assert.equal(checks, 2);
		check_flush(false);
	}
);

it.each(['branch', 'async derived'])(
	'does not drain tasks in a captured %s continuation outside a runner',
	async (context) => {
		let continuation!: Promise<number>;
		const check = async () => {
			(await save(1))();
			try {
				check_flush();
				return 1;
			} finally {
				unsave();
			}
		};
		root(() => {
			if (context === 'branch') {
				branch(() => {
					continuation = check();
				});
			} else {
				async_expression(() => (continuation = check()));
			}
		});
		assert.equal(await continuation, 1);
		check_flush(false);
	}
);

it.each(['standalone root', 'post-render user effect', 'external nested flush'])(
	'drains tasks in an allowed context: %s',
	(context) => {
		const check = () => {
			check_flush(false);
		};
		if (context === 'standalone root') root(check);
		else if (context === 'post-render user effect') root(() => user_effect(check));
		else flushSync(check);
		flushSync();
	}
);

it('flushes initial and subsequent state effects inside a standalone root', () => {
	root(() => {
		const value = state(0);
		const rendered: number[] = [];
		effect(() => {
			rendered.push(get(value));
		});
		assert.deepEqual(rendered, []);
		flushSync();
		assert.deepEqual(rendered, [0]);
		flushSync(() => set(value, 1));
		assert.deepEqual(rendered, [0, 1]);
	});
	assert.lengthOf(warn.mock.calls, 0);
});

it.each([false, true])(
	'lets an effect invalidate itself after a nested flush (async: %s)',
	async (async) => {
		if (!async) disable_async_mode_flag();
		const value = state(0);
		const log: number[] = [];
		root(() => {
			user_effect(() => {
				const current = get(value);
				log.push(current);
				if (current === 0) {
					set(value, 1);
					flushSync();
				}
			});
		});
		await Promise.resolve();
		assert.deepEqual(log, [0, 1]);
		flushSync(() => set(value, 0));
		assert.deepEqual(log, [0, 1, 0, 1]);
	}
);

it.each([false, true])(
	'does not rerun an in-progress effect during a nested flush (async: %s)',
	(async) => {
		if (!async) disable_async_mode_flag();
		const trigger = state(false);
		const nested = state(false);
		const subsequent = state(false);
		const log: string[] = [];
		root(() => {
			user_effect(() => {
				if (get(nested)) {
					log.push('nested');
					set(subsequent, true);
				}
			});
			user_effect(() => {
				if (get(subsequent)) log.push('subsequent');
			});
		});
		root(() => {
			user_effect(() => {
				if (get(trigger)) {
					log.push('before flush');
					assert.equal(
						flushSync(() => set(nested, true)),
						true
					);
					assert.deepEqual(log, ['before flush', 'nested', 'subsequent']);
					log.push('after flush');
				}
			});
			user_effect(() => {
				if (get(trigger)) log.push('outer sibling');
			});
		});
		flushSync();
		flushSync(() => set(trigger, true));
		assert.deepEqual(log, ['before flush', 'nested', 'subsequent', 'after flush', 'outer sibling']);
	}
);

it('flushes earlier ready batches during a nested effect flush', () => {
	const pending = state(false);
	const trigger = state(false);
	const nested = state(false);
	const log: string[] = [];
	let finish = () => {};
	root(() => {
		block(() => {
			if (get(pending)) {
				finish = increment_pending();
				current_batch!.oncommit(() => log.push('earlier commit'));
			}
		});
	});
	flushSync();
	flushSync(() => set(pending, true));
	root(() => {
		user_effect(() => {
			if (get(nested)) log.push('nested');
		});
		user_effect(() => {
			if (get(trigger)) {
				finish();
				flushSync(() => set(nested, true));
				assert.deepEqual(log, ['earlier commit', 'nested']);
				log.push('after flush');
			}
		});
	});
	flushSync();
	flushSync(() => set(trigger, true));
	assert.deepEqual(log, ['earlier commit', 'nested', 'after flush']);
});

it('preserves the outer view of earlier pending writes during a nested flush', () => {
	const pending = state(false);
	const trigger = state(false);
	const nested = state(false);
	const log: boolean[] = [];
	let finish = () => {};
	root(() => {
		block(() => {
			if (get(pending)) finish = increment_pending();
		});
	});
	flushSync();
	flushSync(() => set(pending, true));
	root(() => {
		user_effect(() => {
			if (get(nested)) log.push(get(pending));
		});
		user_effect(() => {
			if (get(trigger) && !get(pending)) {
				flushSync(() => set(nested, true));
				assert.equal(get(pending), false);
			}
		});
	});
	flushSync();
	flushSync(() => set(trigger, true));
	assert.deepEqual(log, [false]);
	finish();
	flushSync();
});

it('merges intersecting pending batches during deeply nested flushes', () => {
	const pending = state(false);
	const count = state(0);
	const hidden = state(0);
	const trigger = state(false);
	const nested = state(false);
	const log: number[][] = [];
	let finish = () => {};
	root(() => {
		block(() => {
			if (get(pending)) finish = increment_pending();
		});
		render_effect(() => {
			log.push([get(count), get(hidden)]);
		});
	});
	flushSync();
	flushSync(() => {
		set(pending, true);
		set(count, 1);
		set(hidden, 1);
	});
	root(() => {
		user_effect(() => {
			if (get(nested)) {
				flushSync(() => set(count, 2));
				assert.deepEqual(
					untrack(() => [get(count), get(hidden)]),
					[2, 0]
				);
			}
		});
		user_effect(() => {
			if (get(trigger)) {
				flushSync(() => set(nested, true));
				assert.deepEqual(
					untrack(() => [get(count), get(hidden)]),
					[2, 0]
				);
			}
		});
	});
	flushSync();
	log.length = 0;
	flushSync(() => set(trigger, true));
	assert.deepEqual(log, []);
	finish();
	flushSync();
	assert.deepEqual(log, [[2, 1]]);
});

it('preserves descendant writes when a nested traversal throws before committing', () => {
	const pending = state(false);
	const count = state(0);
	const doubled = derived(() => get(count) * 2);
	const trigger = state(false);
	const nested = state(false);
	let finish = () => {};
	let fail = true;
	root(() => {
		block(() => {
			if (get(pending)) finish = increment_pending();
		});
	});
	root(() => {
		block(() => {
			if (get(nested) && fail) {
				fail = false;
				internal_set(count, 2);
				throw new Error('nested traversal');
			}
		});
	});
	flushSync();
	flushSync(() => {
		set(pending, true);
		set(count, 1);
	});
	root(() => {
		user_effect(() => {
			if (get(trigger)) {
				assert.equal(
					untrack(() => get(count)),
					0
				);
				assert.equal(
					untrack(() => get(doubled)),
					0
				);
				assert.throws(() => flushSync(() => set(nested, true)), /nested traversal/);
				assert.equal(
					untrack(() => get(count)),
					2
				);
				assert.equal(
					untrack(() => get(doubled)),
					4
				);
			}
		});
	});
	flushSync();
	flushSync(() => set(trigger, true));
	finish();
	flushSync();
});

it.each([false, true])(
	'restores the outer flush after a nested callback throws (async: %s)',
	(async) => {
		if (!async) disable_async_mode_flag();
		const trigger = state(false);
		const value = state(0);
		const log: string[] = [];
		root(() => {
			render_effect(() => {
				log.push(`render ${get(value)}`);
			});
		});
		root(() => {
			user_effect(() => {
				if (get(trigger)) {
					assert.throws(
						() =>
							flushSync(() => {
								set(value, 1);
								throw new Error('nested callback');
							}),
						/nested callback/
					);
					assert.equal(
						untrack(() => get(value)),
						1
					);
					assert.deepEqual(log, []);
					flushSync();
					assert.deepEqual(log, ['render 1']);
					log.push('after flush');
				}
			});
			user_effect(() => {
				if (get(trigger)) log.push('outer sibling');
			});
		});
		flushSync();
		log.length = 0;
		flushSync(() => set(trigger, true));
		assert.deepEqual(log, ['render 1', 'after flush', 'outer sibling']);
		flushSync(() => set(value, 2));
		assert.equal(log.at(-1), 'render 2');
	}
);

it('commits earlier ready work before the outer effect throws', async () => {
	const pending = state(false);
	const trigger = state(false);
	const log: string[] = [];
	let finish = () => {};
	let fail = true;
	root(() => {
		block(() => {
			if (get(pending)) {
				finish = increment_pending();
				current_batch!.oncommit(() => log.push('earlier commit'));
			}
		});
	});
	flushSync();
	flushSync(() => set(pending, true));
	root(() => {
		user_effect(() => {
			if (get(trigger) && fail) {
				fail = false;
				finish();
				flushSync();
				assert.deepEqual(log, ['earlier commit']);
				throw new Error('outer effect');
			}
		});
	});
	flushSync();
	assert.throws(() => flushSync(() => set(trigger, true)), /outer effect/);
	await Promise.resolve();
	await Promise.resolve();
	assert.deepEqual(log, ['earlier commit']);
});

it('preserves task ordering in an asynchronous outer flush', async () => {
	const log: string[] = [];
	root(() => {
		user_effect(() => {
			queue_micro_task(() => log.push('older task'));
			flushSync(() => {
				queue_micro_task(() => log.push('new task'));
			});
			log.push('after flush');
		});
	});
	await Promise.resolve();
	await Promise.resolve();
	assert.deepEqual(log, ['older task', 'new task', 'after flush']);
});

it('keeps flushing inside render effects available in synchronous mode', () => {
	disable_async_mode_flag();
	root(() => {
		render_effect(() => {
			check_flush(false);
		});
	});
});

it('restores the active effect after a branch throws', () => {
	root(() => {
		assert.throws(
			() =>
				branch(() => {
					throw new Error('branch failed');
				}),
			/branch failed/
		);
		check_flush(false);
	});
});
