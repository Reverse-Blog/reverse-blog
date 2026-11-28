const MAX_BODY_BYTES = 4096;
const MAX_URL_LENGTH = 2048;

function clean(value, maxLength = 200) {
	if (typeof value !== 'string') return 'неизвестно';
	return value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
		.slice(0, maxLength) || 'неизвестно';
}

function escapeHtml(value) {
	return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function readBody(request) {
	if (!request.body) return null;
	const reader = request.body.getReader();
	const chunks = [];
	let length = 0;

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		length += value.length;
		if (length > MAX_BODY_BYTES) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}

	const bytes = new Uint8Array(length);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.length;
	}
	try {
		return JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		return null;
	}
}

export default {
	async fetch(request, env) {
		const origin = request.headers.get('Origin');
		const headers = {
			'Access-Control-Allow-Origin': '*',
			'Access-Control-Allow-Methods': 'POST, OPTIONS',
			'Access-Control-Allow-Headers': 'Content-Type',
		};
		if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
		if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers });
		if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
			console.error('Visit notification Worker is missing required configuration.');
			return new Response('Server not configured', { status: 500, headers });
		}

		const ip = request.headers.get('CF-Connecting-IP');
		if (!ip) return new Response('IP unavailable', { status: 400, headers });
		const visitorLimit = await env.VISITOR_LIMIT.limit({ key: ip });
		const totalLimit = await env.TOTAL_LIMIT.limit({ key: 'all-visits' });
		if (!visitorLimit.success || !totalLimit.success) {
			return new Response('Rate limit exceeded', { status: 429, headers });
		}

		const data = await readBody(request);
		if (!data ||
			!Array.isArray(data.languages) || data.languages.length > 10 ||
			data.languages.some((language) => typeof language !== 'string' || language.length > 50) ||
			typeof data.referrer !== 'string' || data.referrer.length > 300) {
			return new Response('Invalid request', { status: 400, headers });
		}

		let pageUrl;
		try {
			if (typeof data.url === 'string') {
				if (data.url.length > MAX_URL_LENGTH) throw new Error('URL too long');
				pageUrl = new URL(data.url);
			} else if (typeof data.path === 'string' && data.path.startsWith('/') &&
				!data.path.startsWith('//') && !data.path.includes('?') &&
				!data.path.includes('#') && data.path.length <= 512) {
				pageUrl = new URL(data.path, origin);
			} else {
				throw new Error('Invalid URL');
			}
			if ((pageUrl.protocol !== 'https:' && pageUrl.protocol !== 'http:') ||
				pageUrl.username || pageUrl.password ||
				pageUrl.href.length > MAX_URL_LENGTH) throw new Error('Invalid URL');
		} catch {
			return new Response('Invalid page URL', { status: 400, headers });
		}

		let referrer = 'неизвестно';
		if (data.referrer) {
			try {
				const url = new URL(data.referrer);
				if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Invalid protocol');
				referrer = url.origin;
			} catch {
				return new Response('Invalid referrer', { status: 400, headers });
			}
		}

		const cf = request.cf || {};
		const location = [cf.city, cf.region, cf.country]
			.filter((part) => typeof part === 'string' && part)
			.map((part) => clean(part))
			.join(', ') || 'неизвестно';
		const message = [
			'👀 <b>Новое посещение сайта</b>',
			'',
			`🌐 <b>Страница:</b> ${escapeHtml(pageUrl.href)}`,
			`📍 <b>Местоположение:</b> ${escapeHtml(location)}`,
			`🔌 <b>IP-адрес:</b> ${escapeHtml(clean(ip, 64))}`,
			`🗣 <b>Языки:</b> ${escapeHtml(clean(data.languages.join(', '), 300))}`,
			`↗️ <b>Источник:</b> ${escapeHtml(clean(referrer, 300))}`,
			`💻 <b>Браузер и устройство:</b> ${escapeHtml(clean(request.headers.get('User-Agent'), 300))}`,
			`🕒 <b>Время (UTC):</b> ${new Date().toISOString().replace('T', ' ').replace('Z', '')}`,
		].join('\n');

		let response;
		try {
			response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					chat_id: env.TELEGRAM_CHAT_ID,
					text: message,
					parse_mode: 'HTML',
					link_preview_options: { is_disabled: true },
				}),
			});
		} catch {
			console.error('Telegram request failed.');
			return new Response('Notification failed', { status: 502, headers });
		}
		if (!response.ok) {
			console.error('Telegram rejected a visit notification:', response.status);
			return new Response('Notification failed', { status: 502, headers });
		}
		let result;
		try {
			result = await response.json();
		} catch {
			console.error('Telegram returned an invalid response.');
			return new Response('Notification failed', { status: 502, headers });
		}
		if (result?.ok !== true) {
			console.error('Telegram did not confirm the visit notification.');
			return new Response('Notification failed', { status: 502, headers });
		}
		return new Response(null, { status: 204, headers });
	},
};
