import { expect, test } from '@playwright/test';

test('beranda menampilkan irisan dan menyaringnya berdasarkan sektor', async ({ page }) => {
	const date = '2026-12-11';
	await page.route('**/api/freshness', (route) =>
		route.fulfill({
			headers: { 'access-control-allow-origin': '*' },
			json: {
				status: 'segar',
				withhold: false,
				reason: 'Sesi terbaru tersedia',
				panel_latest: date,
				index_latest: date,
				index_status: 'segar',
				expected: date,
				checked_at: '2026-12-12T09:00:00+07:00',
				basis: 'panel'
			}
		})
	);
	const row = {
		code: 'TEST',
		name: 'Emiten uji',
		sector: 'Energy',
		industry: 'Oil & Gas',
		close: 170,
		ratio_type: 'PER',
		ratio: 5,
		industry_median: 9,
		roe_pct: null,
		report_date: '2026-09-30',
		fib_low: 165,
		fib_high: 175,
		swing_low_date: '2026-11-24',
		swing_high_date: '2026-12-04'
	};
	await page.route('**/api/screener/value', (route) =>
		route.fulfill({
			headers: { 'access-control-allow-origin': '*' },
			json: {
				price_date: date,
				fundamentals_date: '2026-11-30',
				fundamentals_source: 'https://www.idx.co.id/',
				stock_count: 8,
				comparable_count: 6,
				sectors: ['Energy', 'Technology'],
				rows: [row, { ...row, code: 'DATA', sector: 'Technology', industry: 'Software' }]
			}
		})
	);

	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Screener Saham' })).toBeVisible();
	await expect(page.getByText('Penutupan 11 Des 2026')).toBeVisible();
	await expect(page.getByRole('heading', { name: '2 saham cocok' })).toBeVisible();
	await page.getByLabel('Sektor', { exact: true }).selectOption('Energy');
	await expect(page.getByRole('heading', { name: '1 saham cocok' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Buka chart TEST' })).toHaveAttribute(
		'href',
		'/chart/TEST'
	);
	await expect(page.getByRole('link', { name: 'Detail DATA' })).toHaveCount(0);
});
