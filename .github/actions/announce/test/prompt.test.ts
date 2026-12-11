import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PullSummary, ReleaseContext } from '../src/collect.ts';
import { buildPrompt, PROMPT_BUDGET_BYTES } from '../src/prompt.ts';

function pull(number: number, bodyLength: number): PullSummary {
	return {
		number,
		title: `feat: change ${number}`,
		body: 'x'.repeat(bodyLength),
		author: 'someone',
		labels: [],
		draft: false,
		url: `https://github.com/wolfstar-project/wolfstar.rocks/pull/${number}`
	};
}

function context(merged: PullSummary[], open: PullSummary[] = []): ReleaseContext {
	return {
		repository: 'wolfstar-project/wolfstar.rocks',
		kind: 'site',
		product: 'wolfstar.rocks',
		version: 'v0.20.0',
		fromRef: 'v0.19.1',
		toRef: 'v0.20.0',
		stage: 'stable',
		format: 'auto',
		language: 'English',
		notes: '',
		merged,
		dependencyUpdates: 0,
		open,
		evidence: []
	};
}

describe('the announcement prompt', () => {
	it('keeps every body whole when the release is small', () => {
		const prompt = buildPrompt(context([pull(1, 500), pull(2, 500)]), 3);

		assert.ok(prompt.includes('x'.repeat(500)));
		assert.ok(!prompt.includes('[…truncated]'));
	});

	it('stays under the argument limit for 80 pull requests with long bodies', () => {
		const merged = Array.from({ length: 80 }, (_, index) => pull(index + 1, 3000));
		const open = Array.from({ length: 20 }, (_, index) => pull(1000 + index, 800));

		const prompt = buildPrompt(context(merged, open), 3);

		assert.ok(Buffer.byteLength(prompt) <= PROMPT_BUDGET_BYTES);
		assert.ok(prompt.includes('[…truncated]'));
		for (const item of merged) assert.ok(prompt.includes(`<pull_request number="${item.number}">`), `#${item.number} is still listed`);
	});

	it('counts bytes, not characters', () => {
		const merged = Array.from({ length: 80 }, (_, index) => ({ ...pull(index + 1, 0), body: 'é'.repeat(3000) }));

		assert.ok(Buffer.byteLength(buildPrompt(context(merged), 3)) <= PROMPT_BUDGET_BYTES);
	});
});
