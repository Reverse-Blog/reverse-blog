import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.js';

const limiter = { limit: async () => ({ success: true }) };
const siteOrigin = 'https://www.reverse.blog';
const env = {
	TELEGRAM_BOT_TOKEN: 'test-token',
	TELEGRAM_CHAT_ID: '123',
	VISITOR_LIMIT: limiter,
	TOTAL_LIMIT: limiter,
};

function visit(body = { url: 'https://www.reverse.blog/blog/post/?a=1&b=2#section', languages: ['en', 'ru'], referrer: 'https://example.com' }) {
	const request = new Request('https://worker.example/', {
		method: 'POST',
		headers: {
			Origin: siteOrigin,
			'CF-Connecting-IP': '192.0.2.1',
			'User-Agent': 'Test browser',
		},
		body: typeof body === 'string' ? body : JSON.stringify(body),
	});
	request.cf = { country: 'US', city: 'New York', region: 'New York' };
	return request;
}

test('sends visit details to Telegram without leaking secrets in the response', async (t) => {
	const originalFetch = globalThis.fetch;
	t.after(() => { globalThis.fetch = originalFetch; });
	let payload;
	globalThis.fetch = async (url, options) => {
		assert.equal(url, 'https://api.telegram.org/bottest-token/sendMessage');
		payload = JSON.parse(options.body);
		return Response.json({ ok: true });
	};

	const response = await worker.fetch(visit(), env);
	assert.equal(response.status, 204);
	assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
	assert.equal(payload.chat_id, '123');
	assert.equal(payload.parse_mode, 'HTML');
	assert.equal(payload.link_preview_options.is_disabled, true);
	assert.match(payload.text, /👀 <b>Новое посещение сайта<\/b>/);
	assert.match(payload.text, /https:\/\/www\.reverse\.blog\/blog\/post\/\?a=1&amp;b=2#section/);
	assert.match(payload.text, /IP-адрес:<\/b> 192\.0\.2\.1/);
	assert.match(payload.text, /Местоположение:<\/b> New York, New York, US/);
	assert.match(payload.text, /Языки:<\/b> en, ru/);
	assert.match(payload.text, /Источник:<\/b> https:\/\/example\.com/);
	assert.doesNotMatch(await response.text(), /test-token/);
});

test('accepts visits and CORS preflight from other origins', async (t) => {
	const originalFetch = globalThis.fetch;
	t.after(() => { globalThis.fetch = originalFetch; });
	let text;
	globalThis.fetch = async (_url, options) => {
		text = JSON.parse(options.body).text;
		return Response.json({ ok: true });
	};
	const foreign = visit({ url: 'https://elsewhere.example/page?x=1', languages: [], referrer: '' });
	foreign.headers.set('Origin', 'https://elsewhere.example');
	const response = await worker.fetch(foreign, env);
	assert.equal(response.status, 204);
	assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
	assert.match(text, /https:\/\/elsewhere\.example\/page\?x=1/);

	const noOrigin = visit({ url: 'https://another.example/', languages: [], referrer: '' });
	noOrigin.headers.delete('Origin');
	assert.equal((await worker.fetch(noOrigin, env)).status, 204);
	assert.match(text, /https:\/\/another\.example\//);

	const preflight = new Request('https://worker.example/', {
		method: 'OPTIONS',
		headers: { Origin: 'https://elsewhere.example', 'Access-Control-Request-Method': 'POST' },
	});
	const preflightResponse = await worker.fetch(preflight, env);
	assert.equal(preflightResponse.status, 204);
	assert.equal(preflightResponse.headers.get('Access-Control-Allow-Origin'), '*');
	assert.match(preflightResponse.headers.get('Access-Control-Allow-Methods'), /POST/);
});

test('rejects invalid or oversized payloads', async () => {
	assert.equal((await worker.fetch(visit('{'), env)).status, 400);
	assert.equal((await worker.fetch(visit('a'.repeat(4097)), env)).status, 400);
	assert.equal((await worker.fetch(visit({ url: 'file:///etc/passwd', languages: [], referrer: '' }), env)).status, 400);
	assert.equal((await worker.fetch(visit({ url: 'https://user@www.reverse.blog/', languages: [], referrer: '' }), env)).status, 400);
	assert.equal((await worker.fetch(visit({ url: `https://www.reverse.blog/${'a'.repeat(2048)}`, languages: [], referrer: '' }), env)).status, 400);
});

test('escapes HTML, strips control characters and drops referrer paths', async (t) => {
	const originalFetch = globalThis.fetch;
	t.after(() => { globalThis.fetch = originalFetch; });
	let text;
	globalThis.fetch = async (_url, options) => {
		text = JSON.parse(options.body).text;
		return Response.json({ ok: true });
	};
	const response = await worker.fetch(visit({
		url: 'https://www.reverse.blog/page',
		languages: ['en\n<b>fake</b>'],
		referrer: 'https://example.com/private?token=secret',
	}), env);
	assert.equal(response.status, 204);
	assert.match(text, /Языки:<\/b> en &lt;b&gt;fake&lt;\/b&gt;/);
	assert.doesNotMatch(text, /private|secret/);
});

test('supports older clients that send a path', async (t) => {
	const originalFetch = globalThis.fetch;
	t.after(() => { globalThis.fetch = originalFetch; });
	let text;
	globalThis.fetch = async (_url, options) => {
		text = JSON.parse(options.body).text;
		return Response.json({ ok: true });
	};
	const response = await worker.fetch(visit({ path: '/blog/post/', languages: [], referrer: '' }), env);
	assert.equal(response.status, 204);
	assert.match(text, /https:\/\/www\.reverse\.blog\/blog\/post\//);
	const foreign = visit({ path: '/other/', languages: [], referrer: '' });
	foreign.headers.set('Origin', 'https://elsewhere.example');
	assert.equal((await worker.fetch(foreign, env)).status, 204);
	assert.match(text, /https:\/\/elsewhere\.example\/other\//);
});

test('reports rate limits and Telegram failures', async (t) => {
	const limited = { ...env, VISITOR_LIMIT: { limit: async () => ({ success: false }) } };
	assert.equal((await worker.fetch(visit(), limited)).status, 429);

	const originalFetch = globalThis.fetch;
	t.after(() => { globalThis.fetch = originalFetch; });
	globalThis.fetch = async () => new Response('error', { status: 500 });
	assert.equal((await worker.fetch(visit(), env)).status, 502);
	globalThis.fetch = async () => Response.json({ ok: false });
	assert.equal((await worker.fetch(visit(), env)).status, 502);
});
