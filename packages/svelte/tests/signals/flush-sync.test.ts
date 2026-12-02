import { afterEach, beforeEach, assert, it, vi } from 'vitest';
import { disable_async_mode_flag, enable_async_mode_flag } from '../../src/internal/flags';
import { without_reactive_context } from '../../src/internal/client/dom/elements/bindings/shared';
import { queue_micro_task } from '../../src/internal/client/dom/task';
import { run, save, unsave, unset_context, wait } from '../../src/internal/client/reactivity/async';
import { clear, flushSync, fork } from '../../src/internal/client/reactivity/batch';
import { async_derived } from '../../src/internal/client/reactivity/deriveds';
import {
	block,
	branch,
	effect,
	effect_root,
	render_effect,
	user_effect,
	user_pre_effect
} from '../../src/internal/client/reactivity/effects';
import { set, state } from '../../src/internal/client/reactivity/sources';
import { get } from '../../src/internal/client/runtime';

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
		assert.throws(() => without_reactive_context(() => fork(() => {})), /fork_timing/);
	}
	return log;
}

it.each(['body', 'initial pre effect', 'without reactive context'])(
	'does not drain tasks during branch construction: %s',
	(context) => {
		let log: string[] = [];
		root(() => {
			branch(() => {
				const check = () => {
					log = check_flush();
				};
				if (context === 'initial pre effect') user_pre_effect(check);
				else if (context === 'without reactive context') without_reactive_context(check);
				else check();
			});
		});
		assert.deepEqual(log, ['callback']);
		flushSync();
		assert.deepEqual(log, ['callback', 'task']);
	}
);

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

it('does not drain tasks in a runner or its saved async continuations', async () => {
	let blockers!: ReturnType<typeof run>;
	let checks = 0;
	root(() => {
		// No branch: the runner itself must prevent flushing, including after an await.
		blockers = run([
			() => {
				check_flush();
				checks++;
			},
			async () => {
				const value = (
					await save(
						async_derived(async () => {
							(await save(1))();
							try {
								check_flush();
								checks++;
								return 1;
							} finally {
								unsave();
							}
						})
					)
				)();
				try {
					assert.equal(get(value), 1);
					check_flush();
					checks++;
				} finally {
					unsave();
				}
			}
		]);
	});
	await wait(blockers);
	assert.equal(checks, 3);
	check_flush(false);
});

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

it('restores the construction context after an exception', () => {
	root(() => {
		assert.throws(
			() =>
				branch(() => {
					throw new Error('construction failed');
				}),
			/construction failed/
		);
		check_flush(false);
	});
});
