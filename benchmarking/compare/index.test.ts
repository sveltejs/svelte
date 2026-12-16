import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { devNull } from 'node:os';
import path from 'node:path';
import { assert, onTestFinished, test } from 'vitest';

function setup() {
	// Run the comparison in its own repository, alongside compare/ so it can import ../utils.js.
	const cwd = fs.mkdtempSync(path.join(import.meta.dirname, '../compare-'));
	onTestFinished(() => fs.rmSync(cwd, { recursive: true, force: true }));
	const env = {
		...process.env,
		GIT_DIR: path.join(cwd, '.git'),
		GIT_WORK_TREE: cwd,
		GIT_CONFIG_GLOBAL: devNull,
		GIT_CONFIG_NOSYSTEM: '1'
	};
	const git = (...args: string[]) =>
		execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim();
	const compare = (...refs: string[]) =>
		spawnSync(process.execPath, ['--allow-natives-syntax', 'index.js', ...refs], {
			cwd,
			env,
			encoding: 'utf8'
		});

	git('init', '-q', '-b', 'main');
	git('config', 'user.name', 'Test');
	git('config', 'user.email', 'test@example.com');
	git('commit', '--allow-empty', '-m', 'base');
	for (const file of ['index.js', 'generate-report.js', 'results.template.html']) {
		fs.copyFileSync(path.join(import.meta.dirname, file), path.join(cwd, file));
	}
	fs.writeFileSync(
		`${cwd}/runner.js`,
		`
		import { execFileSync } from 'node:child_process';
		const benchmark = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
		process.send([{ benchmark, time: 1, gc_time: 0 }]);
	`
	);
	return { cwd, git, compare };
}

test('rejects ambiguous remote branches before starting a comparison unless a default matches', () => {
	const { cwd, git, compare } = setup();
	for (const remote of ['origin', 'upstream']) {
		git('remote', 'add', remote, '.');
		git('update-ref', `refs/remotes/${remote}/topic`, 'HEAD');
	}
	fs.mkdirSync(`${cwd}/.results`);
	fs.writeFileSync(`${cwd}/.results/topic.json`, 'cached');
	fs.mkdirSync(`${cwd}/.profiles/topic`, { recursive: true });

	const failure = compare('main', 'topic');
	assert.include(failure.stderr, 'Invalid Git reference: topic');
	assert.notInclude(failure.stdout, 'Benchmarking');
	assert.equal(fs.readFileSync(`${cwd}/.results/topic.json`, 'utf8'), 'cached');
	assert.isTrue(fs.existsSync(`${cwd}/.profiles/topic`));

	git('config', 'checkout.defaultRemote', 'upstream');
	const result = compare('main', 'topic');
	assert.equal(result.status, 0, result.stderr);
	assert.equal(git('config', 'branch.topic.remote'), 'upstream');
});

test('keeps cached results when checkout fails after validation', () => {
	const { cwd, git, compare } = setup();
	git('branch', 'topic');
	fs.writeFileSync(`${cwd}/tracked`, 'committed');
	git('add', 'tracked');
	git('commit', '-m', 'add tracked file');
	fs.writeFileSync(`${cwd}/tracked`, 'local changes');
	fs.mkdirSync(`${cwd}/.results`);
	fs.writeFileSync(`${cwd}/.results/topic.json`, 'cached');

	const result = compare('topic', 'main');
	assert.notEqual(result.status, 0);
	assert.include(result.stdout, 'Benchmarking topic');
	assert.equal(fs.readFileSync(`${cwd}/.results/topic.json`, 'utf8'), 'cached');
});

test('benchmarks the unique merge base of divergent branches', () => {
	const { cwd, git, compare } = setup();
	const base = git('rev-parse', 'HEAD');
	git('branch', 'feature');
	git('commit', '--allow-empty', '-m', 'main');
	git('checkout', '-q', 'feature');
	git('commit', '--allow-empty', '-m', 'feature');

	const result = compare('main', 'main...HEAD');
	assert.equal(result.status, 0, result.stderr);
	const [entry] = JSON.parse(fs.readFileSync(`${cwd}/.results/main...HEAD.json`, 'utf8'));
	assert.equal(entry.benchmark, base);
	assert.equal(git('branch', '--show-current'), 'feature');
});
