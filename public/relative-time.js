const relativeTimeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

function formatTimeSince(date) {
	const elapsedSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
	const units = [
		['year', 60 * 60 * 24 * 365],
		['month', 60 * 60 * 24 * 30],
		['day', 60 * 60 * 24],
		['hour', 60 * 60],
		['minute', 60],
	];

	for (const [unit, seconds] of units) {
		if (elapsedSeconds >= seconds) {
			return relativeTimeFormatter.format(-Math.floor(elapsedSeconds / seconds), unit);
		}
	}

	return 'just now';
}

function updateRelativeTimes() {
	for (const time of document.querySelectorAll('time[data-relative-time]')) {
		const publishedAt = new Date(time.dateTime);
		if (!Number.isNaN(publishedAt.getTime())) {
			time.textContent = formatTimeSince(publishedAt);
		}
	}
}

updateRelativeTimes();
setInterval(updateRelativeTimes, 60 * 1000);
