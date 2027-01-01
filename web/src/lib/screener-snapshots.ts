export type ScreenerSnapshot = { day: string; signature: string; codes: string[] };

export function saveScreenerSnapshot(history: ScreenerSnapshot[], snapshot: ScreenerSnapshot) {
	return [...history, snapshot].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 20);
}
