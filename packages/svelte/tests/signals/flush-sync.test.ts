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

/**
 * Verify both `flushSync()` and `flushSync(fn)`: when `blocked`, tasks remain queued;
 * when `warned`, each call emits a `flush_sync_ignored` warning. The callback always runs once.
 */
function check_flush({
	blocked = true,
	warned = blocked,
	fn = () => {}
}: {
	blocked?: boolean;
	warned?: boolean;
	fn?: () => void;
} = {}) {
	const log: string[] = [];
	const warning_count = warn.mock.calls.length;
	queue_micro_task(() => log.push('task'));
	flushSync();
	assert.deepEqual(log, blocked ? [] : ['task']);
	assert.lengthOf(warn.mock.calls, warning_count + (warned ? 1 : 0));
	assert.equal(
		flushSync(() => {
			assert.lengthOf(warn.mock.calls, warning_count + (warned ? 2 : 0));
			log.push('callback');
			fn();
			return 42;
		}),
		42
	);
	assert.deepEqual(log, blocked ? ['callback'] : ['task', 'callback']);
	assert.lengthOf(warn.mock.calls, warning_count + (warned ? 2 : 0));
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
						check_flush({ fn: () => set(doubled, get(count) * 2) });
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
			check_flush({ fn: () => set(value, 1) });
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
		check_flush({ blocked: false });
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
		check_flush({ blocked: false });
	}
);

it.each(['standalone root', 'external nested flush'])(
	'drains tasks in an allowed context: %s',
	(context) => {
		const check = () => {
			check_flush({ blocked: false });
		};
		if (context === 'standalone root') root(check);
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

it('lets an effect invalidate itself after a nested flush', async () => {
	disable_async_mode_flag();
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
});

it('does not rerun an in-progress effect during a nested flush', () => {
	disable_async_mode_flag();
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

it('restores the outer flush after a nested callback throws', () => {
	disable_async_mode_flag();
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
});

it('keeps flushing inside render effects available in synchronous mode, with a warning', () => {
	disable_async_mode_flag();
	root(() => {
		render_effect(() => {
			check_flush({ blocked: false, warned: true });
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
		check_flush({ blocked: false });
	});
});

it('rejects fork().commit() inside effects, deriveds, block traversal, teardowns, and forks', async () => {
	const value = state(0);
	const trigger = state(0);
	const f = fork(() => set(value, 1));
	const attempts: Array<{ context: string; result: Promise<unknown> }> = [];
	const record = (context: string) => {
		attempts.push({
			context,
			result: f.commit().then(
				() => null,
				(e) => e
			)
		});
	};

	try {
		const d = derived(() => {
			if (get(trigger) === 1) {
				record('derived');
			}
			return get(trigger);
		});

		const destroy = root(() => {
			user_pre_effect(() => {
				if (get(trigger) === 1) record('pre_effect');
			});

			render_effect(() => {
				get(d);
				if (get(trigger) === 1) record('render_effect');
			});

			block(() => {
				if (get(trigger) === 1) record('block');
			});

			user_effect(() => {
				if (get(trigger) === 1) record('user_effect');
				return () => {
					if (get(trigger) === 1) record('teardown');
				};
			});
		});

		flushSync();
		flushSync(() => set(trigger, 1));
		destroy();

		const other = fork(() => {
			record('fork');
		});
		other.discard();

		assert.deepEqual(
			attempts.map((a) => a.context),
			['block', 'pre_effect', 'derived', 'render_effect', 'user_effect', 'teardown', 'fork']
		);

		for (const attempt of attempts) {
			assert.match(String(await attempt.result), /fork_timing/, attempt.context);
		}

		// The rejected attempts must not have committed the fork; committing outside still works
		assert.equal(get(value), 0);
		await f.commit();
		assert.equal(get(value), 1);
	} finally {
		f.discard();
	}
});
