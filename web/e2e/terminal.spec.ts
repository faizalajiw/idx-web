import { layoutLevels } from '../src/lib/terminal/overlayLayout.ts';
import { expect, test } from '@playwright/test';

const day = '2026-12-18';
const headers = {
	'access-control-allow-origin': '*',
	'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
	'access-control-allow-headers': 'content-type'
};

test('Perubahan Fundamental memakai periode, cakupan dan mata uang yang sepadan', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 820 });
	const filing = {
		period_start: '2026-01-01',
		period_end: '2026-09-30',
		period_kind: '9m',
		scope: 'consolidated',
		currency: 'USD',
		audit_status: 'reviewed',
		published_at: '2026-11-20T01:00:00Z',
		publication_precision: 'date',
		source: 'issuer',
		source_url: 'https://example.com/mdka-2026.pdf',
		facts: { revenue: '250000000', net_income_attributable_to_parent: '20000000' }
	};
	const old = {
		...filing,
		period_start: '2025-01-01',
		period_end: '2025-09-30',
		published_at: '2025-12-17T01:00:00Z',
		source_url: 'https://example.com/mdka-2025.pdf',
		facts: { revenue: '200000000', net_income_attributable_to_parent: '-5000000' }
	};
	await page.route('**/api/stocks/MDKA/fundamentals', (route) =>
		route.fulfill({
			headers,
			json: {
				code: 'MDKA',
				filings: [
					{ ...filing, id: 1 },
					{ ...old, id: 2, period_end: '2025-12-31', period_kind: 'annual' },
					{ ...old, id: 3, scope: 'standalone' },
					{ ...old, id: 4, currency: 'IDR' },
					{ ...old, id: 5 }
				]
			}
		})
	);
	await page.goto('/fundamental/MDKA');
	const change = page.getByRole('region', { name: 'Perubahan Fundamental' });
	await expect(change).toContainText('Perubahan +50,00 juta USD (+25,00%)');
	await expect(change).toContainText('Perubahan +25,00 juta USD');
	await expect(change).toContainText(
		'Persentase tidak dihitung karena nilai pembanding nol atau negatif.'
	);
	await expect(change.getByRole('link', { name: 'Laporan pembanding' })).toHaveAttribute(
		'href',
		'https://example.com/mdka-2025.pdf'
	);
	await expect(change).toContainText('Terbit 17 Des 2025');
	await expect(page.getByRole('region', { name: 'Laporan terbaru' })).toContainText(
		'20,00 juta USD'
	);
	await page.getByRole('combobox', { name: 'Cakupan', exact: true }).selectOption('standalone');
	await expect(change).toContainText('Belum ada laporan pembanding');
	await expect(change.getByRole('link', { name: 'Laporan pembanding' })).toHaveCount(0);
	expect(await change.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
});

test('Kurva Kinerja mengelompokkan hasil per hari WIB dan menghitung drawdown', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 800 });
	const position = {
		opened_at: day + 'T10:00:00Z',
		code: 'BBCA',
		lots: 1,
		entry_price: 1000,
		entry_cost_cents: 10020000,
		exit_price: 1100,
		stop: 950,
		note: ''
	};
	const rows = [
		{ id: '1', closed_at: '2026-12-21T10:00:00Z', net_pnl_cents: 1000000 },
		{ id: '2', closed_at: '2026-12-21T18:00:00Z', net_pnl_cents: -500000 },
		{ id: '3', closed_at: '2026-12-22T10:00:00Z', net_pnl_cents: 200000 },
		{ id: '4', closed_at: '2026-12-23T10:00:00Z', net_pnl_cents: -900000 },
		{ id: '5', closed_at: null, net_pnl_cents: 100 },
		{ id: '6', closed_at: null, net_pnl_cents: null, exit_price: null }
	];
	await page.route('**/api/paper/positions', (route) =>
		route.fulfill({ headers, json: [...rows].reverse().map((row) => ({ ...position, ...row })) })
	);
	await page.goto('/paper');
	const curve = page.getByRole('region', { name: 'Kurva Kinerja Paper Trading' });
	await expect(curve.locator('canvas').first()).toBeVisible();
	await expect(curve.getByText('Rp -2.000,00', { exact: true })).toBeVisible();
	await expect(curve.getByText('Rp 10.000,00', { exact: true })).toBeVisible();
	await expect(curve.getByText('Rp 12.000,00', { exact: true })).toBeVisible();
	await expect(curve.getByText(/Dari 4 posisi tertutup/)).toBeVisible();
	await expect(curve.getByText(/belum valid pada 1 posisi tertutup/)).toBeVisible();
	const slider = curve.getByRole('slider', { name: 'Tanggal penutupan' });
	await slider.press('ArrowLeft');
	await expect(slider).toHaveAttribute('aria-valuetext', '22 Des 2026');
	await expect(curve.getByText(/22 Des 2026.*Rp 7.000,00/)).toBeVisible();
	await curve.getByRole('button', { name: 'Drawdown', exact: true }).click();
	await expect(curve.getByText(/22 Des 2026.*Rp 3.000,00/)).toBeVisible();
	expect(await page.locator('main.paper').evaluate((e) => e.scrollWidth)).toBeLessThanOrEqual(320);
});

test('Jurnal Top Picks memisahkan tanggal, varian dan return transaksi selesai', async ({
	page
}) => {
	const row = {
		code: 'BBCA',
		buffer: '0.375',
		status: 'target',
		net: 0.02,
		max_entry: '6000',
		stop: '5700',
		target: '6600',
		last_session: '2027-01-14'
	};
	await page.route('**/api/screener/top-picks-trial', (route) =>
		route.fulfill({ status: 404, headers })
	);
	await page.route('**/api/screener/top-picks-journal', (route) =>
		route.fulfill({
			headers,
			json: {
				cohorts: [
					{
						day: '2026-12-28',
						through: '2027-01-14',
						rows: [row, { ...row, code: 'BYAN', status: 'filled_waiting_for_sessions', net: null }]
					},
					{
						day: '2026-12-23',
						through: '2026-12-28',
						rows: [{ ...row, code: 'ASSA', buffer: '0.250', status: 'outside_entry', net: null }]
					}
				]
			}
		})
	);
	await page.goto('/');
	await page.getByRole('button', { name: 'Top Picks · Uji Coba' }).click();
	await page.getByRole('button', { name: 'Jurnal kinerja' }).click();
	const table = page.getByRole('table', { name: 'Jurnal Top Picks' });
	await expect(table.getByRole('row', { name: /BBCA/ })).toContainText('Target tercapai');
	await expect(table.getByRole('row', { name: /BYAN/ })).toContainText('Masuk, masih dipantau');
	await expect(page.getByText('Return bersih rata-rata').locator('..')).toContainText('+2,00%');
	await page.getByLabel('Tanggal sinyal').selectOption('2026-12-23');
	await expect(page.getByText('Tidak ada kandidat untuk varian dan tanggal ini.')).toBeVisible();
	await page.getByLabel('Varian stop jurnal').selectOption('0.250');
	await expect(table.getByRole('row', { name: /ASSA/ })).toContainText('Di luar batas masuk');
	await expect(page.getByText('Return bersih rata-rata').locator('..')).toContainText(
		'Belum tersedia'
	);
});

test('Review exit membandingkan harga aktual dan membatasi sentuhan ke sesi penuh', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 800 });
	await page.route('**/api/paper/positions', (route) =>
		route.fulfill({
			headers,
			json: [
				{
					id: '1',
					code: 'BBCA',
					opened_at: '2026-12-17T18:00:00Z',
					closed_at: '2026-12-22T18:00:00Z',
					lots: 1,
					entry_price: 1000,
					exit_price: 1075,
					entry_cost_cents: 10020000,
					net_pnl_cents: 697750,
					stop: 950,
					target: 1100,
					note: ''
				}
			]
		})
	);
	let historyRequests = 0;
	await page.route('**/api/stocks/BBCA/history?limit=1000', (route) => {
		historyRequests++;
		return route.fulfill({
			headers,
			json: [
				{ date: '2026-12-18', low: 910, high: 1120, close: 1000 },
				{ date: '2026-12-21', low: 945, high: 1105, close: 1050 },
				{ date: '2026-12-22', low: null, high: null, close: 1050 },
				{ date: '2026-12-23', low: 910, high: 1120, close: 1000 },
				{ date: '2026-12-24', low: null, high: null, close: 1050 }
			]
		});
	});
	await page.goto('/paper');
	const review = page.getByRole('button', { name: 'Review exit BBCA' });
	await expect(review).toBeVisible();
	expect(historyRequests).toBe(0);
	await review.click();
	await expect(page.getByText('Rp 125,00 di atas', { exact: true })).toBeVisible();
	await expect(page.getByText('Rp 25,00 di bawah', { exact: true })).toBeVisible();
	await expect(page.getByText(/Stop dan target tersentuh, urutan belum diketahui/)).toContainText(
		'21 Des 2026'
	);
	await expect(
		page.getByText('Rentang harga tidak lengkap pada 1 sesi.', { exact: true })
	).toBeVisible();
	expect(await page.locator('main.paper').evaluate((e) => e.scrollWidth)).toBeLessThanOrEqual(320);
});

test('Pemantauan posisi memakai EOD dan menandai dua sentuhan dalam satu sesi', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 800 });
	await page.route('**/api/paper/positions', (route) =>
		route.fulfill({
			headers,
			json: [
				{
					id: '1',
					code: 'BBCA',
					opened_at: '2026-12-17T18:00:00Z',
					lots: 1,
					entry_price: 1000,
					entry_cost_cents: 10020000,
					exit_price: null,
					stop: 950,
					target: 1100,
					note: ''
				}
			]
		})
	);
	await page.route('**/api/freshness', (route) =>
		route.fulfill({ headers, json: { expected: '2026-12-23', panel_latest: '2026-12-23' } })
	);
	let historyRequests = 0;
	await page.route('**/api/stocks/BBCA/history?limit=1000', (route) => {
		historyRequests++;
		return route.fulfill({
			headers,
			json: [
				{ date: '2026-12-18', open: 1000, low: 900, high: 1020, close: 1000 },
				{ date: '2026-12-21', open: null, low: 945, high: 1105, close: 1050 },
				{ date: '2026-12-22', open: null, low: null, high: null, close: 1050 }
			]
		});
	});
	await page.goto('/paper');
	const monitor = page.getByRole('button', { name: 'Pantau posisi BBCA' });
	await expect(monitor).toBeVisible();
	expect(historyRequests).toBe(0);
	await monitor.click();
	await expect(page.getByText('Penutupan 22 Des 2026')).toBeVisible();
	await expect(page.getByText('Rp 4.485,00', { exact: true })).toBeVisible();
	await expect(page.getByText('-9,52%', { exact: true })).toBeVisible();
	await expect(page.getByText('4,76%', { exact: true })).toBeVisible();
	await expect(page.getByText(/Stop dan target tersentuh, urutan belum diketahui/)).toContainText(
		'21 Des 2026'
	);
	await expect(page.getByText(/tidak lengkap pada 1 sesi/)).toBeVisible();
	await expect(page.getByText(/belum tersedia untuk sesi 23 Des 2026/)).toBeVisible();
	await expect(page.getByRole('button', { name: 'Tutup posisi BBCA' })).toBeVisible();
	expect(await page.locator('main.paper').evaluate((e) => e.scrollWidth)).toBeLessThanOrEqual(320);
});

test('Review Jurnal membandingkan hasil R dan mencatat cakupan stop', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 800 });
	const position = {
		opened_at: day + 'T10:00:00Z',
		lots: 1,
		entry_price: 1000,
		entry_cost_cents: 10020000,
		exit_price: 1100,
		stop: 950,
		note: ''
	};
	await page.route('**/api/paper/positions', (route) =>
		route.fulfill({
			headers,
			json: [
				{
					...position,
					id: '1',
					code: 'BBCA',
					net_pnl_cents: 1097000,
					note: 'Catatan bebas',
					setup_tag: 'Top Picks'
				},
				{ ...position, id: '2', code: 'BBRI', exit_price: 950, net_pnl_cents: -548500 },
				{ ...position, id: '3', code: 'BMRI', stop: null, net_pnl_cents: 947000 },
				{ ...position, id: '4', code: 'ASII', exit_price: null, net_pnl_cents: null }
			]
		})
	);
	await page.goto('/paper');
	await page.getByText('Review Jurnal', { exact: true }).click();
	const all = page.getByRole('region', { name: 'Semua posisi' });
	await expect(all).toContainText('66,67%');
	await expect(all).toContainText('0,50 R');
	await expect(all).toContainText('2 dari 3 posisi punya hasil R');
	await expect(page.getByRole('region', { name: 'Top Picks', exact: true })).toContainText(
		'2,00 R'
	);
	await expect(page.getByRole('region', { name: 'Tanpa tag' })).toContainText('-1,00 R');
	await page.route('**/api/paper/positions/2/setup', (route) => {
		const { setup_tag } = route.request().postDataJSON();
		expect(route.request().method()).toBe('PUT');
		return route.fulfill({
			headers,
			json: {
				...position,
				id: '2',
				code: 'BBRI',
				exit_price: 950,
				net_pnl_cents: -548500,
				setup_tag
			}
		});
	});
	await page.getByRole('button', { name: 'Ubah tag BBRI' }).click();
	const dialog = page.getByRole('dialog', { name: 'Tag setup BBRI' });
	await dialog.getByLabel('Tag setup', { exact: true }).fill('Pullback');
	await dialog.getByRole('button', { name: 'Simpan tag' }).click();
	await expect(page.getByRole('region', { name: 'Pullback' })).toContainText('-1,00 R');
	await dialog.waitFor({ state: 'hidden' });
	await expect(
		page.getByRole('article').filter({ has: page.getByRole('link', { name: 'BBCA', exact: true }) })
	).toContainText('2,00 R');
	expect(await all.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
});

test('Paper Trading membuka dan menutup posisi simulasi dari chart', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 820 });
	let body: Record<string, unknown> | undefined;
	await page.route('**/api/paper/positions', async (route) => {
		if (route.request().method() === 'GET') return route.fulfill({ headers, json: [] });
		body = { ...route.request().postDataJSON(), opened_at: day + 'T10:00:00Z', exit_price: null };
		return route.fulfill({ headers, status: 201, json: body });
	});
	await page.route('**/api/paper/positions/*/close', async (route) => {
		const exit = route.request().postDataJSON();
		return route.fulfill({
			headers,
			json: { ...body, ...exit, closed_at: day + 'T11:00:00Z', net_pnl_cents: 947000 }
		});
	});
	await page.goto('/chart/TEST');
	await page.getByRole('link', { name: 'Simulasi' }).click();
	await expect(page.getByLabel('Kode saham')).toHaveValue('TEST');
	await page.getByLabel('Harga masuk (Rp)').fill('1000');
	await page.getByLabel('Stop (opsional)').fill('950');
	await page.getByText('Kalkulator Risiko & Ukuran Posisi', { exact: true }).click();
	const calculator = page.locator('.risk-calculator');
	await calculator.getByLabel('Modal tersedia (Rp)').fill('1000000');
	await calculator.getByLabel('Batas risiko per posisi (%)').fill('0.5');
	await expect(
		calculator.getByText('Modal atau batas risiko belum cukup untuk 1 lot.')
	).toBeVisible();
	await expect(calculator.getByRole('button', { name: 'Isi jumlah lot' })).toHaveCount(0);
	await calculator.getByLabel('Batas risiko per posisi (%)').fill('2');
	await expect(calculator.getByText('3 lot', { exact: true })).toBeVisible();
	await expect(calculator.getByText('Rp 300.600,00', { exact: true })).toBeVisible();
	await expect(calculator.getByText('Rp 16.455,00', { exact: true })).toBeVisible();
	await calculator.getByRole('button', { name: 'Isi jumlah lot' }).click();
	await expect(page.getByLabel('Jumlah lot')).toHaveValue('3');
	await calculator.getByLabel('Modal tersedia (Rp)').fill('200000');
	await calculator.getByLabel('Batas risiko per posisi (%)').fill('100');
	await expect(calculator.getByText('1 lot', { exact: true })).toBeVisible();
	await calculator.getByRole('button', { name: 'Isi jumlah lot' }).click();
	await expect(page.getByLabel('Jumlah lot')).toHaveValue('1');
	await page.getByLabel('Stop (opsional)').fill('1000');
	await expect(calculator.getByText(/tempatkan stop di bawah harga masuk/)).toBeVisible();
	await page.getByLabel('Stop (opsional)').fill('950');
	await page.getByLabel('Alasan masuk').fill('Uji rencana');
	await page.getByRole('button', { name: 'Buka posisi simulasi' }).click();
	await page.getByRole('button', { name: 'Tutup posisi TEST' }).click();
	expect(body).toMatchObject({ lots: 1, entry_price: 1000, stop: 950 });
	await page.getByLabel('Harga keluar (Rp)').fill('1100');
	await page.getByLabel('Catatan keluar').fill('Target tercapai');
	await page.getByRole('button', { name: 'Simpan penutupan' }).click();
	await expect(page.getByRole('article')).toContainText('Rp 9.470');
	await expect(page.getByRole('article')).toContainText('Target tercapai');
	await expect(page.getByRole('button', { name: 'Tutup posisi TEST' })).toHaveCount(0);
});

test('Ringkasan risiko membedakan posisi terbuka, tanpa stop, dan rencana baru', async ({
	page
}) => {
	await page.setViewportSize({ width: 320, height: 800 });
	const position = {
		opened_at: day + 'T10:00:00Z',
		lots: 1,
		entry_price: 1000,
		entry_cost_cents: 10020000,
		exit_price: null,
		stop: 950
	};
	await page.route('**/api/paper/positions', (route) =>
		route.fulfill({
			headers,
			json: [
				{ ...position, id: '1', code: 'BBCA' },
				{ ...position, id: '2', code: 'BBRI', stop: null },
				{ ...position, id: '3', code: 'BMRI', exit_price: 1100 }
			]
		})
	);
	await page.goto('/paper');
	const summary = page.getByRole('region', { name: 'Ringkasan Risiko Portofolio' });
	await summary.getByLabel('Modal portofolio (Rp)').fill('1000000');
	await summary.getByLabel('Batas risiko portofolio (%)').fill('1');
	await expect(summary.getByText('Rp 200.400,00', { exact: true })).toBeVisible();
	await expect(summary.getByText('Rp 799.600,00', { exact: true })).toBeVisible();
	await expect(summary.getByText('Rp 5.485,00 (0,55%)', { exact: true })).toBeVisible();
	await expect(summary.getByText('1 posisi tanpa stop valid belum dihitung (BBRI).')).toBeVisible();
	await page.getByLabel('Harga masuk (Rp)').fill('1000');
	await expect(
		summary.getByText('Tambahkan stop yang valid untuk menghitung risiko rencana ini.')
	).toBeVisible();
	await page.getByLabel('Stop (opsional)').fill('950');
	await expect(summary.getByText('Rp 10.970,00 (1,10%)', { exact: true })).toBeVisible();
	await expect(summary.getByText('Risiko terhitung setelah masuk melewati batas.')).toBeVisible();
	await summary.getByLabel('Modal portofolio (Rp)').fill('250000');
	await expect(summary.getByText('Modal portofolio tidak cukup untuk rencana ini.')).toBeVisible();
	expect(await summary.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
});

test('Top Picks menampilkan logo emiten dan inisial saat logo tidak tersedia', async ({ page }) => {
	await page.route('**/api/screener/top-picks-trial', (route) =>
		route.fulfill({
			headers,
			json: {
				complete: false,
				market_sessions: [day],
				rows: ['BBCA', 'TEST'].map((code) => ({
					code,
					day,
					buffer: '0.375',
					max_entry: '100.9',
					stop: code === 'BBCA' ? '90.2' : '99.8',
					target: '120.1',
					status: 'filled_waiting_for_sessions',
					target_timing: {
						as_of: day,
						samples: 200,
						hits: code === 'BBCA' ? 25 : 1,
						median: code === 'BBCA' ? '2027-01-06' : undefined
					},
					net: null
				}))
			}
		})
	);
	await page.goto('/');
	await page.getByRole('button', { name: 'Top Picks · Uji Coba' }).click();
	const trial = page.locator('article');
	await expect(trial.getByText(/Jika target tercapai/)).toContainText('06 Jan 2027');
	await expect(trial.getByText(/Sampel belum cukup/)).toBeVisible();
	const logo = trial.getByRole('link', { name: 'BBCA', exact: true }).locator('img');
	await expect(logo).toHaveAttribute('src', '/logos/BBCA.png');
	await expect(logo).toHaveJSProperty('complete', true);
	expect(await logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
	const fallback = trial.getByRole('link', { name: 'TEST', exact: true });
	await expect(fallback.locator('[aria-hidden="true"]')).toHaveText('TE');
	await expect(fallback).toHaveAttribute('href', '/chart/TEST');
	let writes = 0;
	await page.route('**/api/paper/positions', (route) => {
		if (route.request().method() !== 'GET') writes++;
		return route.fulfill({ headers, json: [] });
	});
	await expect(trial.getByRole('link', { name: 'Simulasikan TEST' })).toHaveCount(0);
	await page.setViewportSize({ width: 390, height: 820 });
	await trial.getByRole('link', { name: 'Simulasikan BBCA' }).click();
	await expect(page.getByLabel('Kode saham')).toHaveValue('BBCA');
	await expect(page.getByLabel('Harga masuk (Rp)')).toHaveValue('100');
	await expect(page.getByLabel('Stop (opsional)')).toHaveValue('91');
	await expect(page.getByLabel('Target (opsional)')).toHaveValue('121');
	await expect(page.getByLabel('Alasan masuk')).toHaveValue(/Top Picks.*2026-12-18.*0,375 ATR/);
	await expect(page.getByLabel('Tag setup (opsional)', { exact: true })).toHaveValue('Top Picks');
	await expect(page.getByRole('button', { name: 'Buka posisi simulasi' })).toBeEnabled();
	expect(writes).toBe(0);
});

test('Profil menampilkan akun terverifikasi dan dapat memuat ulang setelah gagal', async ({
	page
}) => {
	let attempt = 0;
	await page.route('**/api/account', async (route) => {
		attempt++;
		await route.fulfill({
			status: attempt === 1 ? 503 : 200,
			headers,
			json: attempt === 1 ? { detail: 'Unavailable' } : { email: 'trader@example.com' }
		});
	});
	await page.goto('/');
	const profile = page.getByRole('button', { name: 'Profil saya' });
	await profile.click();
	const dialog = page.locator('#ml-profile');
	await expect(dialog.getByText('Info akun gagal dimuat.')).toBeVisible();
	await dialog.getByRole('button', { name: 'Coba lagi' }).click();
	await expect(dialog.getByText('trader@example.com')).toBeVisible();
	await expect(profile).toHaveText('T');
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	for (const width of [320, 375, 390, 801, 1100, 1440]) {
		await page.setViewportSize({ width, height: 740 });
		await profile.click();
		await expect(dialog).toBeInViewport({ ratio: 1 });
		const box = (await profile.boundingBox())!;
		expect(box.x + box.width).toBeLessThanOrEqual(width);
		expect(box.x).toBeGreaterThan(width - 70);
		await expect(dialog.getByRole('button', { name: 'Keluar' })).toBeInViewport({ ratio: 1 });
		await page.keyboard.press('Escape');
	}
	const origin = new URL(page.url()).origin;
	await page.route('**/cdn-cgi/access/logout?*', (route) => route.fulfill({ body: 'Keluar' }));
	await profile.click();
	await dialog.getByRole('button', { name: 'Keluar' }).click();
	await expect(page).toHaveURL(
		`${origin}/cdn-cgi/access/logout?returnTo=${encodeURIComponent(origin + '/')}`
	);
});
const stock = {
	code: 'TEST',
	name: 'Emiten uji',
	sector: 'Energy',
	industry: 'Coal',
	close: 75,
	percent: 1,
	change: 1,
	ratio_type: 'PER',
	ratio: 5,
	per: 5,
	pbv: 2,
	industry_median: 10,
	roe_pct: 10,
	report_date: '2026-09-30',
	fib_low: 72,
	fib_high: 77,
	swing_low_date: '2026-12-02',
	swing_high_date: '2026-12-10',
	levels: { '0': 85, '61.8': 77, '78.6': 72, '100': 65 },
	valuation: 'cheap',
	position: 'inside',
	discount: 50,
	distance: 2,
	retracement: 65,
	support: 65,
	resistance: 85,
	checks: { 'Valuasi murah': true, 'Zona Fibonacci': true },
	tags: ['Sweep bawah'],
	value: 100000
};
const universe = [
	stock,
	{ ...stock, code: 'VALU', position: 'above', discount: 20, close: 80 },
	{ ...stock, code: 'ZONE', valuation: 'expensive', discount: -3 },
	{ ...stock, code: 'NONE', valuation: null, position: null, discount: null }
];

test('Preset Screener menyimpan, menerapkan, dan memperbarui filter serta urutan', async ({
	page
}) => {
	await page.addInitScript(() => {
		if (localStorage.getItem('ml:presets') === null) {
			localStorage.setItem(
				'ml:presets',
				JSON.stringify({
					Lama: { filter: { sector: 'Energy' }, band: '61.8-78.6', lookback: 90, tab: 1 }
				})
			);
		}
	});
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/');
	const criteria = page.getByLabel('Kriteria', { exact: true });
	await criteria.selectOption('0');
	await page.getByLabel('Sektor', { exact: true }).selectOption('Energy');
	await page.getByLabel('Urutkan', { exact: true }).selectOption('median_value_20');
	await page.getByRole('button', { name: 'Balik urutan' }).click();
	await page.getByRole('button', { name: /^Filter/ }).click();
	const filter = page.getByRole('dialog');
	await filter.getByLabel('Median transaksi 20 sesi min. (Rp miliar)').fill('5');
	await filter.getByRole('button', { name: 'Lihat hasil' }).click();
	const openPresets = () => page.getByRole('button', { name: 'Preset', exact: true }).click();
	await openPresets();
	const presets = page.getByRole('dialog', { name: 'Preset Screener' });
	await presets.getByLabel('Nama preset baru').fill('Likuid');
	await presets.getByRole('button', { name: 'Simpan preset baru' }).click();
	await expect(presets.getByRole('status')).toHaveText('Preset Likuid disimpan.');
	await page.reload();
	await openPresets();
	await presets.getByLabel('Preset tersimpan').selectOption('Likuid');
	await presets.getByRole('button', { name: 'Terapkan' }).click();
	await expect(criteria).toHaveValue('0');
	await expect(page.getByLabel('Sektor', { exact: true })).toHaveValue('Energy');
	await expect(page.getByLabel('Urutkan', { exact: true })).toHaveValue('median_value_20');
	await page.getByRole('button', { name: /^Filter/ }).click();
	const liquidity = filter.getByLabel('Median transaksi 20 sesi min. (Rp miliar)');
	await expect(liquidity).toHaveValue('5');
	await liquidity.fill('8');
	await filter.getByRole('button', { name: 'Lihat hasil' }).click();
	await openPresets();
	await presets.getByRole('button', { name: 'Perbarui dari filter saat ini' }).click();
	await expect(presets.getByRole('status')).toHaveText('Preset Likuid diperbarui.');
	const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ml:presets') ?? '{}'));
	expect(saved.Likuid).toMatchObject({
		filter: { minLiquidityBillions: 8 },
		sort: 'median_value_20',
		asc: true
	});
	await presets.getByRole('button', { name: 'Hapus preset' }).click();
	await expect(presets.getByRole('option', { name: 'Likuid' })).toHaveCount(0);
	await presets.getByLabel('Preset tersimpan').selectOption('Lama');
	await presets.getByRole('button', { name: 'Terapkan' }).click();
	await expect(criteria).toHaveValue('1');
	await expect(page.getByLabel('Urutkan', { exact: true })).toHaveValue('discount');
});

test('Snapshot Screener membandingkan dua closing dengan aturan preset yang sama', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	let closing = day;
	let candidates = ['BBCA', 'BBRI'];
	await page.route('**/api/freshness', (route) =>
		route.fulfill({
			headers,
			json: {
				status: 'segar',
				withhold: false,
				panel_latest: closing,
				expected: closing
			}
		})
	);
	await page.route('**/api/screener/value*', (route) =>
		route.fulfill({
			headers,
			json: {
				price_date: closing,
				rows: [],
				universe: candidates.map((code) => ({ ...stock, code })),
				sectors: ['Energy'],
				stock_count: candidates.length,
				comparable_count: candidates.length
			}
		})
	);
	const dialog = page.getByRole('dialog', { name: 'Preset Screener' });
	const comparison = dialog.getByRole('region', { name: 'Perbandingan snapshot Screener' });
	const open = () => page.getByRole('button', { name: 'Preset', exact: true }).click();
	await page.goto('/');
	await open();
	await dialog.getByLabel('Nama preset baru').fill('Harian');
	await dialog.getByRole('button', { name: 'Simpan preset baru' }).click();
	await dialog.getByRole('button', { name: 'Bandingkan snapshot' }).click();
	await comparison.getByRole('button', { name: /Simpan snapshot/ }).click();
	await expect(comparison).toContainText('18 Des 2026');
	await expect(comparison.getByRole('button', { name: /Simpan snapshot/ })).toHaveCount(0);
	closing = '2026-12-21';
	candidates = ['BBRI', 'BMRI'];
	await page.reload();
	await open();
	await dialog.getByLabel('Preset tersimpan').selectOption('Harian');
	await dialog.getByRole('button', { name: 'Bandingkan snapshot' }).click();
	await comparison.getByRole('button', { name: /Simpan snapshot/ }).click();
	for (const [label, code] of [
		['Masuk', 'BMRI'],
		['Bertahan', 'BBRI'],
		['Keluar', 'BBCA']
	]) {
		await comparison.getByText(label + ' (1)', { exact: true }).click();
		await expect(comparison.getByRole('link', { name: code, exact: true })).toHaveAttribute(
			'href',
			'/chart/' + code
		);
	}
	await dialog.getByRole('button', { name: 'Tutup preset' }).click();
	await page.getByLabel('Kriteria', { exact: true }).selectOption('0');
	await open();
	await expect(comparison.getByRole('button', { name: 'Gunakan filter preset' })).toBeVisible();
	await dialog.getByRole('button', { name: 'Perbarui dari filter saat ini' }).click();
	await expect(comparison).toContainText('Belum ada snapshot untuk pengaturan preset ini.');
});

test('filter median transaksi berlaku sebelum paginasi dan mengabaikan data kurang', async ({
	page
}) => {
	const illiquid = Array.from({ length: 40 }, (_, i) => ({
		...stock,
		code: 'L' + String(i).padStart(3, '0'),
		median_value_20: 500_000_000,
		discount: 70
	}));
	const data = [
		...illiquid,
		{ ...stock, code: 'BBCA', median_value_20: 1_000_000_000 },
		{ ...stock, code: 'UNKN', median_value_20: null }
	];
	await page.route('**/api/screener/value*', (route) =>
		route.fulfill({
			headers,
			json: {
				price_date: day,
				fundamentals_date: '2026-11-30',
				sectors: ['Energy'],
				stock_count: data.length,
				comparable_count: data.length,
				rows: [stock],
				universe: data
			}
		})
	);
	await page.goto('/');
	const table = page.getByRole('table', { name: 'Hasil screener' });
	await expect(table.getByText('L000', { exact: true })).toBeVisible();
	await expect(table.getByText('BBCA', { exact: true })).toHaveCount(0);
	await page.getByRole('button', { name: /^Filter/ }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Median transaksi 20 sesi min. (Rp miliar)').fill('1');
	await dialog.getByRole('button', { name: 'Lihat hasil' }).click();
	await expect(table.getByText('BBCA', { exact: true })).toBeVisible();
	await expect(table.locator('tbody > tr')).toHaveCount(1);
	await expect(page.getByRole('heading', { name: '1 saham cocok' })).toBeVisible();
});
test.beforeEach(async ({ page }, testInfo) => {
	if (testInfo.title !== 'Smart Auto mengatur chart tanpa request radar tambahan')
		await page.addInitScript(() => {
			if (!localStorage.getItem('ml:chartMode'))
				localStorage.setItem('ml:chartMode', JSON.stringify('custom'));
		});
	await page.route('**/api/freshness', (route) =>
		route.fulfill({
			headers,
			json: { status: 'segar', withhold: false, panel_latest: day, expected: day }
		})
	);
	await page.route('**/api/screener/value*', (route) =>
		route.fulfill({
			headers,
			json: {
				price_date: day,
				fundamentals_date: '2026-11-30',
				sectors: ['Energy'],
				stock_count: 4,
				comparable_count: 3,
				rows: [stock],
				universe
			}
		})
	);
	await page.route('**/api/stocks/*/technical', (route) =>
		route.fulfill({
			headers,
			json: {
				code: route.request().url().split('/').at(-2),
				bars: Array.from({ length: 18 }, (_, i) => ({
					date: '2026-12-' + String(i + 1).padStart(2, '0'),
					open: 74,
					close: 75,
					low: 73,
					high: 77,
					volume: 22000,
					ma_short: 72,
					ma_long: 74,
					rsi: 49
				}))
			}
		})
	);
	await page.route('**/api/chart-tools/*', (route) => {
		const horizon = Number(new URL(route.request().url()).searchParams.get('horizon'));
		return route.fulfill({
			headers,
			json: {
				code: 'TEST',
				date: day,
				events: [{ date: day, side: 1, label: 'Sweep bawah', level: 74, end: null }],
				activity: [{ date: day, net: 500, value_ratio: 2, spike: true }],
				scenario: { entry_ref: 75, stop: 70, target: 85, rr: 2 },
				projection: {
					base: 75,
					horizon,
					bands: [-1, 0, 1].map((sign) =>
						Array.from({ length: horizon }, (_, i) => 75 + (sign * (i + 1)) / 2)
					),
					similar_pct: 1,
					hits: 5,
					tested: 10
				}
			}
		});
	});
	let watching = false;
	await page.route('**/api/watchlist**', (route) => {
		const method = route.request().method();
		if (method === 'POST' || method === 'DELETE') watching = method === 'POST';
		return route.fulfill({ headers, json: watching ? [{ code: 'TEST', close: 75 }] : [] });
	});
});
test('ponsel memuat arus asing setelah panel pasar dibuka', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	let foreignRequests = 0;
	await page.route('**/api/foreign-flow?*', (route) => {
		foreignRequests++;
		return route.fulfill({
			headers,
			json: { date: day, top_net_in: [{ code: 'FLOW', net: 500 }] }
		});
	});
	await page.route('**/api/market/overview', (route) =>
		route.fulfill({ headers, json: { index: { close: 7000, percent: 0 } } })
	);
	await page.goto('/');
	await expect(page.locator('.ml-tape').getByText('IHSG')).toBeVisible();
	await expect(page.getByRole('table', { name: 'Hasil screener' })).toBeVisible();
	const toggle = page.getByRole('button', { name: 'Panel pasar', exact: true });
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	expect(foreignRequests).toBe(0);
	await toggle.click();
	const rail = page.getByRole('complementary', { name: 'Ringkasan pasar' });
	await expect(rail.getByRole('link', { name: /FLOW/ })).toBeVisible();
	expect(foreignRequests).toBe(1);
	await page.keyboard.press('Escape');
	await expect(rail).toBeHidden();
});

test('chart menunda pola Smart Money sampai Radar dipakai', async ({ page }) => {
	let radarRequests = 0;
	await page.route('**/api/smart-money/patterns', (route) => {
		radarRequests++;
		return route.fulfill({
			headers,
			json: { date: day, groups: [{ label: 'Akumulasi diam-diam', emitters: [{ code: 'TEST' }] }] }
		});
	});
	await page.goto('/chart/TEST');
	await expect(page.locator('.canvas canvas').first()).toBeVisible();
	await page.getByRole('button', { name: /^Smart Money/ }).click();
	await expect(page.getByText('Net asing 10 sesi')).toBeVisible();
	expect(radarRequests).toBe(0);
	await page.getByRole('button', { name: 'Predictive Market Radar' }).click();
	await expect(page.locator('.legend')).toContainText('Akumulasi diam-diam');
	await expect(page.getByLabel('Pola radar').locator('option').last()).toHaveText(
		'Akumulasi diam-diam'
	);
	expect(radarRequests).toBe(1);
	await page.getByRole('button', { name: 'Tutup alat' }).click();
	await expect(page.locator('.legend')).toContainText('Akumulasi diam-diam');
});

test('chart mempertahankan penutupan dan Cone saat Open sesi terakhir kosong', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.route('**/api/stocks/TEST/technical', (route) =>
		route.fulfill({
			headers,
			json: {
				code: 'TEST',
				bars: [
					{ date: '2026-12-17', open: 70, high: 73, low: 69, close: 72, volume: 18000 },
					{ date: day, open: null, high: 75, low: 72, close: 75, volume: 22000 }
				]
			}
		})
	);
	await page.goto('/chart/TEST');
	await expect(page.locator('.canvas canvas').first()).toBeVisible();
	await expect(page.getByText('Open tidak tersedia')).toBeVisible();
	await expect(page.locator('.values')).toContainText(/C\s+75/);
	await expect(page.locator('.legend')).toContainText('Simulasi +5 sesi');
	await expect(page.getByText('Harga dan sesi riset belum cocok.', { exact: false })).toHaveCount(
		0
	);
	await page.getByRole('button', { name: 'Chart Insight' }).click();
	const insight = page.getByRole('region', { name: 'Chart Insight' });
	await expect(insight).toContainText('Open tidak tersedia');
	await expect(insight).toContainText('Data MA belum lengkap');
	await expect(insight).toContainText('72,50');
	await expect(insight).not.toContainText(/NaN|undefined/);
	expect(errors).toEqual([]);
});

test('Chart Insight membaca penutupan, menjelaskan konflik dan mengikuti horizon', async ({
	page
}) => {
	await page.goto('/chart/TEST');
	await page.getByRole('button', { name: 'Chart Insight' }).click();
	const insight = page.getByRole('region', { name: 'Chart Insight' });
	await expect(insight.getByRole('button', { name: 'Ringkas' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect(insight).toContainText('MA20 masih di bawah MA50');
	await expect(insight).toContainText('3 dari 4 terpenuhi');
	await expect(insight).toContainText('72,50');
	await expect(insight).toContainText('85,00 (+13,33%)');
	await expect(insight.getByText(/P50 adalah median/)).toBeHidden();
	await insight.getByRole('button', { name: 'Belajar' }).click();
	await expect(insight.getByText(/P50 adalah median/)).toBeVisible();
	await expect(insight.getByText('Sweep bawah')).toBeVisible();
	await expect(insight.getByText('Rp 500')).toBeVisible();
	await expect(insight.getByText('5,00× / 10,00×')).toBeVisible();
	await page.getByLabel('Sesi simulasi').selectOption('10');
	await expect(insight).toContainText('Simulasi Cone · +10 sesi');
	await expect(insight.locator('.bands')).toContainText('80,00');
	await expect(insight.locator('.bands')).not.toContainText('72,50');
	await page.getByRole('button', { name: /^Smart Money/ }).click();
	await expect(insight).toHaveCount(0);
});

test('Chart Insight memisahkan arus lengkap, data kosong dan simulasi dengan acuan berbeda', async ({
	page
}) => {
	await page.route('**/api/chart-tools/*', (route) =>
		route.fulfill({
			headers,
			json: {
				code: 'TEST',
				date: day,
				events: [{ date: '2026-12-17', label: 'Sweep atas', level: 78, side: -1, end: null }],
				activity: Array.from({ length: 10 }, (_, i) => ({
					date: '2026-12-' + String(i + 9).padStart(2, '0'),
					net: i === 0 ? null : -100
				})),
				scenario: { entry_ref: 76, stop: 71, target: 86, rr: 2 },
				projection: { base: 76, horizon: 5, bands: [[71], [76], [81]] }
			}
		})
	);
	await page.goto('/chart/TEST');
	await page.getByRole('button', { name: 'Chart Insight' }).click();
	const insight = page.getByRole('region', { name: 'Chart Insight' });
	await insight.getByRole('button', { name: 'Belajar' }).click();
	await expect(insight).toContainText('asing menjual bersih dalam 5 sesi');
	await expect(insight).toContainText('3 dari 5 terpenuhi');
	await expect(insight.getByText('Rp -500')).toBeVisible();
	await expect(insight.locator('.pair').filter({ hasText: 'Net 10 sesi' })).toContainText('—');
	await expect(insight).not.toContainText('Sweep atas');
	await expect(insight).toContainText('Cone belum tersedia');
	await expect(insight).not.toContainText('Target simulasi');
});

test('Chart Insight tetap terbuka dan mengikuti emiten saat berganti chart', async ({ page }) => {
	await page.route('**/api/market/leaders?*', (route) =>
		route.fulfill({ headers, json: { date: day, rows: [universe[2]] } })
	);
	await page.goto('/chart/TEST');
	const toggle = page.getByRole('button', { name: 'Chart Insight' });
	const insight = page.getByRole('region', { name: 'Chart Insight' });
	const zone = page
		.getByRole('complementary', { name: 'Ringkasan pasar' })
		.getByRole('link', { name: /ZONE/ });
	await toggle.click();
	await expect(insight).toContainText('TEST ·');
	await zone.click();
	await expect(page).toHaveURL(/\/chart\/ZONE$/);
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(insight).toContainText('ZONE ·');
	await expect(insight).not.toContainText('TEST ·');
	await page.getByRole('button', { name: 'Tutup alat' }).click();
	await page.goBack();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('Chart Insight menahan riset jika penutupan berbeda', async ({ page }) => {
	await page.goto('/chart/VALU');
	await page.getByRole('button', { name: 'Chart Insight' }).click();
	await expect(page.getByText('Insight menunggu harga dan sesi riset yang sesuai.')).toBeVisible();
	await expect(page.getByRole('region', { name: 'Chart Insight' })).toHaveCount(0);
});

test('Chart Insight di ponsel bisa dibuka tanpa menyalakan overlay', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.addInitScript(() =>
		localStorage.setItem('ml:studies', JSON.stringify({ cone: false, setup: false }))
	);
	let requests = 0;
	page.on('request', (request) => {
		if (request.url().includes('/api/chart-tools/')) requests++;
	});
	await page.goto('/chart/TEST');
	await expect(page.locator('.canvas canvas').first()).toBeVisible();
	await page.getByRole('button', { name: 'Alat', exact: true }).click();
	const toggle = page.getByRole('button', { name: 'Chart Insight' });
	await expect(toggle).toBeVisible();
	expect(requests).toBe(0);
	await toggle.click();
	const insight = page.getByRole('region', { name: 'Chart Insight' });
	await expect(insight).toContainText('72,50');
	expect(requests).toBe(1);
	await insight.getByRole('button', { name: 'Belajar' }).click();
	expect(await insight.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
	await expect(page.locator('.legend')).toHaveCount(0);
	await page.getByRole('button', { name: 'Opsi chart' }).click();
	await expect(page.getByRole('button', { name: 'Cone', exact: true })).toHaveAttribute(
		'aria-pressed',
		'false'
	);
});

test('Screener menunggu pilihan emiten sebelum memuat grafik', async ({ page }) => {
	const requests: string[] = [];
	page.on('request', (request) => {
		if (request.url().endsWith('/technical')) requests.push(request.url());
	});
	await page.goto('/');
	const preview = page.getByRole('button', { name: 'Pratinjau TEST' });
	await expect(preview).toBeVisible();
	const card = page.locator('section.screen');
	const sidebar = page.getByRole('complementary', { name: 'Ringkasan pasar' });
	for (const height of [864, 1000]) {
		await page.setViewportSize({ width: 1920, height });
		await expect
			.poll(async () => {
				const cardBottom = await card.evaluate((el) => el.getBoundingClientRect().bottom);
				const sidebarBottom = await sidebar.evaluate((el) => el.getBoundingClientRect().bottom);
				return Math.abs(cardBottom - sidebarBottom);
			})
			.toBeLessThanOrEqual(1);
	}
	await expect(page.locator('.preview')).toHaveCount(0);
	expect(requests).toEqual([]);
	await preview.click();
	await expect(preview).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('.preview canvas').first()).toBeInViewport();
	expect(requests).toHaveLength(1);
	expect(requests[0]).toMatch(/\/stocks\/TEST\/technical$/);
});

test('Alert Watchlist menampilkan sinyal EOD dan menyimpan batas harga', async ({ page }) => {
	let withhold = false;
	const candidate = { kind: 'Double bottom', state: 'detected', detected: day };
	const breakout = { kind: 'Falling wedge', state: 'confirmed', detected: day, confirmed: day };
	await page.route('**/api/freshness', (route) =>
		route.fulfill({ headers, json: { withhold, panel_latest: day, expected: day } })
	);
	await page.route('**/api/watchlist**', (route) =>
		route.fulfill({
			headers,
			json: [
				{ code: 'TEST', close: 75 },
				{ code: 'ZONE', close: 75 }
			]
		})
	);
	await page.route('**/api/screener/value*', (route) =>
		route.fulfill({
			headers,
			json: {
				price_date: day,
				rows: [],
				universe: [
					{
						...stock,
						change: 5,
						doubles: [candidate],
						wedges: [breakout, breakout],
						tags: ['BOS naik', 'CHoCH naik']
					},
					{ ...stock, code: 'ZONE', change: -5, fib_high: 85, tags: ['BOS turun'] },
					{ ...stock, code: 'NONE', wedges: [breakout], tags: ['BOS naik'] }
				]
			}
		})
	);
	const rules: Record<string, unknown> = {};
	await page.route('**/api/watchlist/alerts', (r) => r.fulfill({ headers, json: rules }));
	await page.route('**/api/watchlist/alerts/*', (r) => {
		const code = r.request().url().split('/').at(-1)!;
		if (r.request().method() === 'DELETE') delete rules[code];
		else rules[code] = r.request().postDataJSON();
		return r.fulfill({ headers, status: 204 });
	});
	let historyRequests = 0;
	let performanceRequests = 0;
	await page.route('**/api/watchlist/alert-performance', (route) => {
		performanceRequests++;
		const stats = { n: 1, win: 100, mean: 2, mfe: 3, mae: -1 };
		const row = {
			kind: 'Double bottom',
			stage: 'breakout',
			alerts: 1,
			periods: { '5': stats },
			false_pct: null,
			false_n: 0
		};
		return route.fulfill({
			headers,
			json: {
				date: day,
				start: '2026-10-02',
				watchlist: { rows: [row], recent: [] },
				market: { rows: [{ ...row, kind: 'Falling wedge' }], recent: [] }
			}
		});
	});
	await page.route('**/api/watchlist/pattern-history/*', (r) => {
		historyRequests++;
		const code = r.request().url().split('/').at(-1);
		return r.fulfill({
			headers,
			json: {
				code,
				date: day,
				start: '2026-11-20',
				available: true,
				rows: [
					{
						kind: 'Double bottom',
						status: 'failed',
						detected: '2026-12-01',
						confirmed: '2026-12-10',
						changed: day
					},
					{ kind: 'Falling wedge', status: 'expired', detected: '2026-12-03', changed: day }
				]
			}
		});
	});
	await page.goto('/pantau');
	const open = page.getByRole('button', { name: 'Alert Watchlist', exact: true });
	const panel = page.getByRole('region', { name: 'Alert Watchlist' });
	await open.click();
	await expect(
		panel.getByText('Masuk zona Fibonacci 72–77 · Tembus resistance 20 sesi')
	).toBeVisible();
	await expect(panel.getByText('Tembus support 20 sesi')).toBeVisible();
	await expect(panel.getByRole('link', { name: 'NONE' })).toHaveCount(0);
	const patterns = panel.getByRole('region', { name: 'Pola Watchlist' });
	await expect(patterns.getByRole('link')).toHaveCount(2);
	await expect(patterns.getByRole('link', { name: 'TEST Falling wedge' })).toHaveAttribute(
		'href',
		'/chart/TEST?pattern=falling-wedge'
	);
	await patterns.getByLabel('Jenis alert pola').selectOption('detected');
	await expect(patterns.getByRole('link')).toHaveCount(1);
	await expect(patterns).toContainText('Double bottom');
	await patterns.getByLabel('Jenis alert pola').selectOption('failed');
	await expect(patterns.getByRole('link')).toHaveCount(0);
	await expect(patterns).toContainText('Tidak ada pola untuk filter ini.');
	expect(historyRequests).toBe(0);
	await panel.getByRole('button', { name: 'Riwayat hasil alert' }).click();
	const history = panel.getByRole('region', { name: 'Riwayat hasil alert' });
	await expect(history).toContainText('Breakout gagal');
	await history.getByLabel('Hasil pola').selectOption('expired');
	await expect(history).toContainText('Kedaluwarsa');
	await expect(history).not.toContainText('Breakout gagal');
	expect(historyRequests).toBe(1);
	expect(performanceRequests).toBe(0);
	await panel.getByRole('button', { name: 'Kinerja alert pola' }).click();
	const performance = panel.getByRole('region', { name: 'Kinerja alert pola' });
	await expect(performance.getByRole('row', { name: /Double bottom/ })).toContainText('1 / 1');
	await performance.getByLabel('Cakupan kinerja alert').selectOption('market');
	await expect(performance.getByRole('row', { name: /Falling wedge/ })).toContainText('1 / 1');
	await performance.getByLabel('Periode kinerja alert').selectOption('10');
	await expect(performance.getByRole('row', { name: /Falling wedge/ })).toContainText('0 / 1');
	expect(performanceRequests).toBe(1);
	await panel.getByRole('button', { name: 'Kinerja alert pola' }).click();
	await panel.getByLabel('Emiten').selectOption('TEST');
	await panel.getByLabel('Batas harga').fill('75');
	await panel.getByRole('button', { name: 'Simpan batas' }).click();
	await expect(panel).toContainText('Mencapai batas atas 75');
	await panel.getByLabel('Emiten').selectOption('ZONE');
	await panel.getByLabel('Arah').selectOption('below');
	await panel.getByLabel('Batas harga').fill('75');
	await panel.getByRole('button', { name: 'Simpan batas' }).click();
	await expect(panel).toContainText('Mencapai batas bawah 75');
	await page.reload();
	await open.click();
	await expect(panel).toContainText('Mencapai batas atas 75');
	await panel.getByLabel('Emiten').selectOption('TEST');
	await panel.getByRole('button', { name: 'Hapus batas' }).click();
	await expect(panel).not.toContainText('Mencapai batas atas 75');
	await expect(panel).toContainText('Mencapai batas bawah 75');
	withhold = true;
	await page.reload();
	await open.click();
	await expect(panel).toContainText('Menunggu data penutupan yang terverifikasi.');
	await expect(panel).not.toContainText('Mencapai batas bawah 75');
	await expect(panel).not.toContainText('Tembus support 20 sesi');
	await expect(patterns).toHaveCount(0);
});

test('Watchlist memuat logo pada halaman yang dibuka', async ({ page }) => {
	const codes = Array.from({ length: 120 }, (_, i) => 'A' + (100 + i));
	const requests = new Set<string>();
	await page.route('**/api/watchlist', (route) =>
		route.fulfill({ headers, json: codes.map((code) => ({ code, close: 75 })) })
	);
	await page.route('**/logos/manifest.json', (route) =>
		route.fulfill({
			json: { entries: codes.map((code) => ({ code, status: 'ok', file: code + '.svg' })) }
		})
	);
	await page.route('**/logos/A*.svg', (route) => {
		requests.add(new URL(route.request().url()).pathname);
		return route.fulfill({
			contentType: 'image/svg+xml',
			body: '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><rect width="22" height="22" fill="blue"/></svg>'
		});
	});
	await page.goto('/pantau');
	const first = page.locator('main img[src="/logos/A100.svg"]');
	const last = page.locator('main img[src="/logos/A219.svg"]');
	await expect(first).toHaveJSProperty('naturalWidth', 22);
	await expect(first).toHaveAttribute('loading', 'lazy');
	await expect(last).toHaveCount(0);
	expect(requests.has('/logos/A219.svg')).toBe(false);
	expect(requests.size).toBeLessThan(codes.length);
	const pager = page.getByRole('navigation', { name: 'Halaman Watchlist' });
	for (let i = 0; i < 4; i++) await pager.getByRole('button', { name: 'Berikutnya' }).click();
	await last.scrollIntoViewIfNeeded();
	await expect(last).toHaveJSProperty('naturalWidth', 22);
});

test('Card Watchlist mengisi ruang sidebar dan pratinjau chart tetap bisa dibuka', async ({
	page
}) => {
	await page.setViewportSize({ width: 1920, height: 864 });
	await page.route('**/api/watchlist', (route) =>
		route.fulfill({
			headers,
			json: Array.from({ length: 25 }, (_, i) => ({ code: 'A' + (100 + i), close: 75 }))
		})
	);
	await page.goto('/pantau');
	const main = page.getByRole('main');
	const card = main.locator('section').first();
	const sidebar = page.getByRole('complementary', { name: 'Ringkasan pasar' });
	const first = card.getByRole('link', { name: 'A100', exact: true });
	const last = card.getByRole('link', { name: 'A124', exact: true });
	await expect(first).toBeInViewport();
	await expect(last).not.toBeInViewport();

	for (const height of [864, 1000]) {
		await page.setViewportSize({ width: 1920, height });
		await expect
			.poll(async () => {
				const cardBottom = await card.evaluate((el) => el.getBoundingClientRect().bottom);
				const sidebarBottom = await sidebar.evaluate((el) => el.getBoundingClientRect().bottom);
				return Math.abs(cardBottom - sidebarBottom);
			})
			.toBeLessThanOrEqual(1);
	}
	await last.scrollIntoViewIfNeeded();
	await expect(last).toBeInViewport();
	await expect(page.locator('html')).toHaveJSProperty('scrollTop', 0);
	await last.locator('..').getByText('75', { exact: true }).click();
	await expect(main.locator('canvas').first()).toBeInViewport();
});

test('Watchlist menyaring seluruh daftar dan kembali saat halaman terakhir kosong', async ({
	page
}) => {
	let stocks = Array.from({ length: 26 }, (_, i) => ({
		code: 'A' + (100 + i),
		close: 75,
		percent: i === 25 ? -1 : 1
	}));
	await page.route('**/api/watchlist**', (route) => {
		if (route.request().method() === 'DELETE') stocks = stocks.slice(0, -1);
		return route.fulfill({ headers, json: stocks });
	});
	await page.goto('/pantau');
	const main = page.getByRole('main');
	const pager = main.getByRole('navigation', { name: 'Halaman Watchlist' });
	const next = pager.getByRole('button', { name: 'Berikutnya' });
	const last = main.getByRole('link', { name: 'A125', exact: true });
	await expect(main.locator('a[href^="/chart/"]')).toHaveCount(25);
	await next.click();
	await expect(pager).toContainText('26–26 dari 26 saham');
	await expect(next).toBeDisabled();
	await expect(last).toBeVisible();
	const filter = main.getByRole('textbox', { name: 'Filter kode Watchlist' });
	await filter.fill('A100');
	await expect(main.getByRole('link', { name: 'A100', exact: true })).toBeVisible();
	await expect(pager).toHaveCount(0);
	await filter.clear();
	await expect(pager).toContainText('1–25 dari 26 saham');
	await main.getByRole('button', { name: /^Turun/ }).click();
	await expect(last).toBeVisible();
	await expect(pager).toHaveCount(0);
	await main.getByRole('button', { name: /^Turun/ }).click();
	await next.click();
	await main.getByRole('button', { name: 'Hapus A125 dari watchlist', exact: true }).click();
	await expect(pager).toHaveCount(0);
	await expect(main.locator('a[href^="/chart/"]')).toHaveCount(25);
	await expect(last).toHaveCount(0);
});

test('filter mandiri, sortir, preset dan perubahan watchlist', async ({ page }) => {
	await page.goto('/');
	const table = page.getByRole('table', { name: 'Hasil screener' });
	await expect(table.getByRole('row')).toHaveCount(2);
	await page.getByRole('button', { name: 'Valuasi Murah' }).click();
	await expect(table.getByText('VALU', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Zona Fibonacci', exact: true }).first().click();
	await expect(table.getByText('ZONE', { exact: true })).toBeVisible();
	await page.getByRole('button', { name: 'Semua Saham' }).click();
	await expect(table.getByRole('row')).toHaveCount(5);
	await table.getByRole('button', { name: 'Diskon' }).click();
	await expect(table.locator('tbody tr').first()).toContainText('ZONE');
	await page.getByRole('button', { name: 'Filter' }).click();
	await page.getByLabel('Diskon min. (%)').fill('30');
	await page.getByRole('button', { name: 'Lihat hasil' }).click();
	const presets = page.getByRole('button', { name: 'Preset', exact: true });
	await presets.click();
	await page.getByLabel('Nama preset baru').fill('Diskon besar');
	await page.getByRole('button', { name: 'Simpan preset baru' }).click();
	await page.getByRole('button', { name: 'Tutup preset' }).click();
	await page.getByRole('button', { name: 'Reset', exact: true }).click();
	await presets.click();
	await page.getByLabel('Preset tersimpan').selectOption('Diskon besar');
	await page.getByRole('button', { name: 'Terapkan' }).click();
	await expect(table.getByRole('row')).toHaveCount(2);
	await table.getByRole('button', { name: 'Tambah ke watchlist TEST' }).click();
	await page.getByRole('button', { name: 'Watchlist', exact: true }).click();
	await table.getByRole('button', { name: 'Hapus dari watchlist TEST' }).click();
	await expect(page.getByText('Tidak ada saham pantauan', { exact: false })).toBeVisible();
});
test('perintah, rentang, indikator, gambar dan layar penuh', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.goto('/');
	const nav = page.getByRole('navigation', { name: 'Navigasi utama' });
	await expect(nav.getByRole('link')).toHaveText([
		'Screener',
		'Chart',
		'Watchlist',
		'Paper Trading',
		'Academy'
	]);
	const sidebar = page.getByRole('complementary', { name: 'Ringkasan pasar' });
	await expect(sidebar.getByRole('heading', { name: 'Aktivitas pasar' })).toBeVisible();
	await expect(sidebar.getByRole('heading', { name: 'Watchlist' })).toHaveCount(0);
	await expect(page.getByRole('link', { name: 'Chart TEST', exact: true })).toBeVisible();
	await page.keyboard.press('/');
	await page.getByLabel('Perintah', { exact: true }).fill('test fib');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/chart\/TEST\?fib=1/);
	await expect(page.getByRole('heading', { name: 'Hasil penyaringan' })).toBeVisible();
	await page.getByLabel('Rentang grafik').selectOption({ label: '60 sesi' });
	await page.getByRole('button', { name: 'Ganti tipe chart' }).click();
	await page.getByRole('switch', { name: 'RSI 14' }).click();
	await expect(page.getByRole('button', { name: 'RSI', exact: true })).toHaveAttribute(
		'aria-pressed',
		'false'
	);
	await page.getByRole('button', { name: 'Garis horizontal' }).click();
	await page.locator('.canvas').click({ position: { x: 130, y: 100 } });
	await page.getByRole('button', { name: 'Hapus garis' }).click();
	for (const name of ['Perbesar', 'Perkecil', 'Reset chart', 'Tutup alat', 'Layar penuh'])
		await page.getByRole('button', { name, exact: true }).click();
	await expect(page.locator('.workspace')).toHaveClass(/full/);
	await page.keyboard.press('Escape');
	await expect(page.locator('.workspace')).not.toHaveClass(/full/);
	await page.keyboard.press('Control+k');
	await expect(page.getByLabel('Cari halaman atau emiten')).toBeFocused();
	expect(errors).toEqual([]);
});
test('chart mengisi layar tanpa menggulir halaman saat panel dan ukuran layar berubah', async ({
	page
}) => {
	await page.setViewportSize({ width: 1920, height: 640 });
	const movers = Array.from({ length: 8 }, (_, i) => ({
		code: 'A' + (100 + i),
		value: 100_000,
		net: 500
	}));
	await page.route('**/api/market/leaders?*', (route) =>
		route.fulfill({ headers, json: { date: day, rows: movers } })
	);
	await page.route('**/api/foreign-flow?*', (route) =>
		route.fulfill({
			headers,
			json: { date: day, top_net_in: movers.slice(0, 6) }
		})
	);
	await page.goto('/chart/TEST');
	await expect(page.locator('.legend')).toContainText('TP1');
	const workspace = page.locator('.workspace');
	const fullscreen = page.getByRole('button', { name: 'Layar penuh' });
	async function fits(full = false) {
		await expect
			.poll(() =>
				workspace.evaluate((el, full) => {
					const root = document.documentElement;
					const bounds = el.getBoundingClientRect();
					const chart = el.querySelector('.canvas table')?.getBoundingClientRect();
					const mobile = innerWidth <= 800;
					const edge = document
						.querySelector(mobile ? '.ml-header nav' : '.ml-cmd')!
						.getBoundingClientRect().top;
					const bottom = full ? innerHeight : edge - (mobile ? 7 : 12);
					return (
						root.scrollHeight === innerHeight &&
						root.scrollWidth === innerWidth &&
						Math.abs(bounds.bottom - bottom) < 1 &&
						(!full || (bounds.top === 0 && bounds.width === innerWidth)) &&
						!!chart &&
						chart.height > 60 &&
						chart.bottom <= bounds.bottom &&
						Math.abs(chart.height - el.querySelector('.canvas')!.clientHeight) <= 2
					);
				}, full)
			)
			.toBe(true);
	}
	await fits();
	await page.getByRole('button', { name: 'Predictive Intelligence' }).click();
	await expect(page.locator('.ml-rail a')).toHaveCount(15);
	await page.mouse.move(100, 400);
	await page.mouse.wheel(0, 1300);
	await expect
		.poll(() => page.locator('.ml-rail').evaluate((el) => el.scrollTop))
		.toBeGreaterThan(0);
	await fits();
	await fullscreen.click();
	await fits(true);
	await page.keyboard.press('Escape');
	await fits();
	await page.getByRole('button', { name: 'Tutup alat' }).click();
	await page.getByRole('button', { name: 'Panel pasar' }).click();
	for (const [width, height] of [
		[1366, 768],
		[390, 844],
		[320, 568],
		[844, 390]
	]) {
		await page.setViewportSize({ width, height });
		await fits();
	}
	await page.getByRole('button', { name: 'Opsi chart' }).click();
	await page.getByRole('button', { name: 'Auto Setup' }).click();
	await expect(page.locator('.legend')).not.toContainText('TP1');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'Auto Setup' })).toBeHidden();
	await fullscreen.click();
	await fits(true);
	await fullscreen.click();
	await fits();
});
test('Bandingkan saham memakai tanggal bersama dan baru memuat emiten saat diminta', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	let compareRequests = 0;
	await page.route('**/api/stocks/ZONE/technical', (route) => {
		compareRequests++;
		return route.fulfill({
			headers,
			json: {
				code: 'ZONE',
				bars: [
					{ date: '2026-11-30', close: 999 },
					{ date: '2026-12-17', close: 150 },
					{ date: day, close: 180 },
					{ date: '2026-12-21', close: 999 }
				]
			}
		});
	});
	await page.goto('/chart/TEST');
	await page.getByRole('button', { name: 'Opsi chart' }).click();
	await page.getByRole('button', { name: 'Bandingkan saham', exact: true }).click();
	const compare = page.getByRole('dialog', { name: 'Bandingkan saham' });
	await expect(compare).toBeVisible();
	expect(compareRequests).toBe(0);
	await compare.getByLabel('Emiten pembanding').fill('TEST');
	await expect(compare.getByRole('button', { name: 'Bandingkan', exact: true })).toBeDisabled();
	await compare.getByLabel('Emiten pembanding').fill('zone');
	await compare.getByRole('button', { name: 'Bandingkan', exact: true }).click();
	await expect(compare.getByLabel('Ringkasan perbandingan')).toContainText('ZONE +20,00%');
	await expect(compare).toContainText('17 Des 2026 – 18 Des 2026 · 2 sesi bersama');
	await expect(compare.locator('canvas').first()).toBeVisible();
	expect(await compare.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	expect(compareRequests).toBe(1);
	await compare.getByRole('button', { name: 'Tutup perbandingan' }).click();
	await expect(compare).toHaveCount(0);
	await expect(page.locator('.legend')).toContainText('Simulasi +5 sesi');
});

test('Catatan saham tersimpan per emiten dan draf bisa dibuang', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/chart/TEST');
	const open = page.getByRole('button', { name: 'Catatan', exact: true });
	await open.click();
	const draft = page.getByLabel('Catatan riset');
	await draft.fill('Pantau volume saat menguji resistance.');
	await page.getByRole('button', { name: 'Simpan catatan' }).click();
	await expect(draft).toBeHidden();
	await page.goto('/chart/ZONE');
	await open.click();
	await expect(draft).toHaveValue('');
	await page.goto('/chart/TEST');
	await open.click();
	await expect(draft).toHaveValue('Pantau volume saat menguji resistance.');
	await draft.fill('Draf baru');
	await page.keyboard.press('Escape');
	await expect(draft).toBeVisible();
	await page.getByRole('button', { name: 'Buang perubahan' }).click();
	await open.click();
	await expect(draft).toHaveValue('Pantau volume saat menguji resistance.');
	await draft.fill('');
	await page.getByRole('button', { name: 'Simpan catatan' }).click();
	await page.reload();
	await open.click();
	await expect(draft).toHaveValue('');
});

test('Replay Chart mengikuti sesi perdagangan tanpa membocorkan data penutupan berikutnya', async ({
	page
}) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.route('**/api/stocks/TEST/technical', (route) =>
		route.fulfill({
			headers,
			json: {
				code: 'TEST',
				bars: ['2026-12-10', '2026-12-11', '2026-12-14', day].map((date, i) => ({
					date,
					open: i === 2 ? null : 60,
					high: 76,
					low: 59,
					close: [61, 62, 65, 75][i],
					volume: 100,
					ma_short: 56 + i,
					ma_long: 54,
					rsi: 50 + i
				}))
			}
		})
	);
	await page.goto('/chart/TEST');
	await expect(page.locator('.legend')).toContainText('Simulasi +5 sesi');
	await page.getByRole('button', { name: 'Replay Chart' }).click();
	const replay = page.getByRole('dialog', { name: 'Replay Chart' });
	await expect(replay.locator('canvas').first()).toBeVisible();
	await replay.getByLabel('Sesi awal replay').selectOption('2026-12-11');
	await expect(replay.locator('.quotes')).toContainText('C 62');
	await expect(replay).not.toContainText('C 75');
	await expect(replay).not.toContainText('P90');
	await replay.getByRole('button', { name: 'Sesi berikutnya' }).click();
	await expect(replay).toContainText('Open tidak tersedia');
	await expect(replay.locator('.quotes')).toContainText('14 Des 2026');
	await expect(replay.locator('.timeline')).toContainText('+4,84%');
	await replay.getByRole('button', { name: 'Sesi sebelumnya' }).click();
	await expect(replay.locator('.quotes')).toContainText('C 62');
	await replay.getByLabel('Kecepatan replay').selectOption({ label: '2×' });
	await replay.getByRole('button', { name: 'Putar replay' }).click();
	await expect(replay).toContainText('Sesi terakhir');
	await expect(replay.locator('.quotes')).toContainText('C 75');
	await expect(replay.getByRole('button', { name: 'Sesi berikutnya' })).toBeDisabled();
	await replay.getByRole('button', { name: 'Ulangi dari awal' }).click();
	await expect(replay.locator('.quotes')).toContainText('C 62');
	await page.keyboard.press('Escape');
	await expect(replay).toHaveCount(0);
	await expect(page.locator('.legend')).toContainText('Simulasi +5 sesi');
	expect(errors).toEqual([]);
});

test('Replay Chart di ponsel menjaga pengaturan chart dan berhenti saat dijeda', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/chart/TEST');
	await page.getByRole('button', { name: 'Replay Chart' }).click();
	const replay = page.getByRole('dialog', { name: 'Replay Chart' });
	await expect(replay.locator('canvas').first()).toBeVisible();
	expect(
		await replay.evaluate(
			(node) => node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight
		)
	).toBe(true);
	await replay.getByRole('button', { name: 'MA 20/50' }).click();
	await expect(replay.locator('.quotes')).not.toContainText('MA20');
	await replay.getByRole('button', { name: 'Putar replay' }).click();
	await replay.getByRole('button', { name: 'Jeda replay' }).click();
	await page.keyboard.press('ArrowRight');
	await expect(replay.locator('.timeline')).toContainText('+1 sesi');
	await replay.getByRole('button', { name: 'Keluar dari replay' }).click();
	await expect(page.locator('.values')).toContainText('MA20');
});

test('cone memakai +5 sesi saat preferensi lama tidak tersedia lagi', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('ml:horizon', '60'));
	await page.goto('/chart/TEST');
	await expect(page.getByLabel('Sesi simulasi')).toHaveValue('5');
	await expect(page.locator('.legend')).toContainText('Simulasi +5 sesi');
});

test('overlay chart mengikuti horizon dan tetap aktif saat panel ditutup', async ({ page }) => {
	await page.addInitScript(() => {
		const original = CanvasRenderingContext2D.prototype.fillText;
		CanvasRenderingContext2D.prototype.fillText = function (label, x, y, ...rest) {
			if (
				['P10', 'P50', 'P90'].includes(label) &&
				x >= 0 &&
				x < this.canvas.clientWidth &&
				y >= 0 &&
				y < this.canvas.clientHeight
			) {
				this.canvas.dataset[label.toLowerCase()] = 'visible';
			}
			original.call(this, label, x, y, ...rest);
		};
	});
	await page.goto('/chart/TEST');
	const legend = page.locator('.legend');
	const cone = page.locator('.canvas canvas[data-p10][data-p50][data-p90]');
	await expect(cone).toBeVisible();
	await expect(legend).toContainText('TP1 85');
	const horizon = page.getByLabel('Sesi simulasi');
	await expect(horizon).toHaveValue('5');
	await expect(horizon.locator('option')).toHaveText(['+5', '+10']);
	await expect(legend).toContainText('Simulasi +5 sesi');
	await page.getByRole('button', { name: 'Predictive Intelligence' }).click();
	const panelHorizon = page.getByLabel('Horizon proyeksi');
	await expect(panelHorizon.locator('option')).toHaveText(['5 sesi', '10 sesi']);
	await horizon.selectOption('10');
	await expect(panelHorizon).toHaveValue('10');
	await expect(legend).toContainText('Simulasi +10 sesi');
	await expect(legend).toContainText('P90 80');
	for (const name of [
		'ML Detector',
		'Transaction Intelligence',
		'Smart Money',
		'Predictive Market Radar',
		'ML Confluence'
	]) {
		await page.getByRole('button', { name }).first().click();
	}
	await page.getByRole('button', { name: 'Tutup alat' }).click();
	for (const text of [
		'Net asing',
		'Nilai transaksi',
		'Sweep bawah 74',
		'Radar EOD',
		'Valuasi murah ✓'
	])
		await expect(legend).toContainText(text);
	await page.getByRole('button', { name: 'Ganti tipe chart' }).click();
	await expect(cone).toBeVisible();
	await page.getByRole('button', { name: 'Cone', exact: true }).click();
	await expect(cone).toHaveCount(0);
	await expect(legend).not.toContainText('P90');
	await page.getByRole('button', { name: 'Auto Setup' }).click();
	await expect(legend).not.toContainText('TP1');
});
test('hasil dari sesi lain tidak digambar di chart', async ({ page }) => {
	await page.route('**/api/chart-tools/*', (route) =>
		route.fulfill({
			headers,
			json: {
				code: 'TEST',
				date: '2026-12-17',
				scenario: { entry_ref: 75, stop: 70, target: 85, rr: 2 }
			}
		})
	);
	await page.goto('/chart/TEST');
	await expect(page.locator('.legend')).toContainText('Data indikator tidak tersedia');
	await expect(page.locator('.legend')).not.toContainText('TP1');
	await page.getByRole('button', { name: 'Chart Insight' }).click();
	const insight = page.getByRole('region', { name: 'Chart Insight' });
	await expect(insight).toContainText('simulasi belum tersedia');
	await expect(insight).not.toContainText('Target simulasi');
});
test('sesi basi menahan hasil', async ({ page }) => {
	await page.route('**/api/freshness', (route) =>
		route.fulfill({
			headers,
			json: { panel_latest: day, withhold: true, reason: 'Sesi sudah lewat' }
		})
	);
	await page.goto('/');
	await expect(page.getByRole('status').filter({ hasText: 'Sesi sudah lewat' })).toBeVisible();
	await expect(page.getByRole('table', { name: 'Hasil screener' })).toHaveCount(0);
});

test('chart basi tetap menampilkan deteksi historis tanpa proyeksi', async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem('ml:studies', JSON.stringify({ detector: true, setup: true, cone: true }))
	);
	await page.route('**/api/freshness', (route) =>
		route.fulfill({
			headers,
			json: { status: 'basi', panel_latest: day, withhold: true, reason: 'Sesi sudah lewat' }
		})
	);
	await page.goto('/chart/TEST');
	await expect(page.getByText(/Data terlambat/)).toBeVisible();
	await expect(page.locator('.legend')).toContainText('Sweep bawah');
	await expect(page.locator('.legend')).not.toContainText(/TP1|P90/);
	await expect(page.getByRole('button', { name: 'Auto Setup' })).toBeDisabled();
});

test('pola ganda menyaring status dan menghitung biaya', async ({ page }) => {
	const event = {
		kind: 'Double bottom',
		points: [
			['2026-12-01', 73],
			['2026-12-06', 77],
			['2026-12-10', 73]
		],
		boundary: 73,
		detected: '2026-12-12',
		changed: day,
		state: 'confirmed',
		confirmed: day
	};
	await page.route('**/api/screener/value*', (route) =>
		route.fulfill({
			headers,
			json: {
				price_date: day,
				rows: [],
				universe: [
					{
						...stock,
						doubles: [event],
						wedges: [
							{ ...event, kind: 'Falling wedge', state: 'detected', changed: day },
							{ ...event, kind: 'Falling wedge', state: 'failed', changed: day },
							{ ...event, kind: 'Rising wedge', state: 'confirmed', changed: day }
						],
						confluence_scores: { 'Double bottom': 30, 'Falling wedge': 80, 'Rising wedge': 99 },
						breakout_confirmation: {
							'Double bottom': {
								date: day,
								side: 'up',
								volume_ratio: 1.8,
								momentum_pct: 4.2,
								sector_edge_pp: 0.7,
								passed: 3,
								available: 3
							}
						},
						false_breakout: {
							'Rising wedge': {
								status: 'late_failed',
								date: day,
								confirmed: day,
								side: 'up',
								sessions_after: 5,
								level: 80,
								close_price: 77,
								distance_pct: -3.75,
								reclaimed: false,
								reasons: ['close_inside', 'weak_volume']
							}
						}
					},
					{ ...stock, code: 'BBCA', doubles: [{ ...event, state: 'invalid', confirmed: null }] }
				]
			}
		})
	);
	await page.route('**/api/chart-tools/*', (route) =>
		route.fulfill({
			headers,
			json: {
				code: 'TEST',
				date: day,
				events: [],
				activity: [],
				doubles: [
					{ ...event, returns: { 5: 1.05 }, market: 'up', median_value: 2e9, followed3: true }
				]
			}
		})
	);
	await page.goto('/chart/TEST');
	const picker = page.getByLabel('Pilih pola langsung');
	await expect(picker).toHaveValue('auto');
	await expect(page.locator('.graph .note')).toContainText('Terkonfirmasi');
	await expect(page.locator('.graph .note')).toContainText('Double bottom');
	const confirmation = page.locator('.breakout-check');
	await expect(confirmation.locator('summary')).toContainText('Dukungan kuat · 3/3');
	const extraRequests: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('/api/')) extraRequests.push(request.url());
	});
	await confirmation.locator('summary').click();
	await expect(confirmation.getByText('Volume 1,80×')).toBeVisible();
	await expect(confirmation.getByText('Momentum 4,20%')).toBeVisible();
	await expect(confirmation.getByText('Sektor vs pasar 0,70 poin persentase')).toBeVisible();
	expect(extraRequests).toEqual([]);
	await confirmation.locator('summary').click();
	await page.getByLabel('Pintasan alat chart').selectOption('patterns');
	const priority = page.locator('.auto-ranking li');
	await expect(priority).toHaveCount(2);
	await expect(priority.first()).toContainText('Breakout terbaru');
	await expect(priority.nth(1)).toContainText('Menunggu konfirmasi');

	await picker.selectOption('');
	await expect(confirmation).toHaveCount(0);
	await expect(page.locator('.false-breakout')).toHaveCount(0);
	await picker.selectOption('Rising wedge');
	const fb = page.locator('.false-breakout');
	await expect(fb.locator('summary')).toContainText('Breakout gagal lanjutan · Kembali ke dalam (H+5)');
	extraRequests.length = 0;
	await fb.locator('summary').click();
	await expect(fb.getByText('Penutupan kembali ke dalam batas pola')).toBeVisible();
	await expect(fb.getByText('Volume breakout di bawah rata-rata 20 sesi')).toBeVisible();
	expect(extraRequests).toEqual([]);
	await picker.selectOption('');
	await page.reload();
	await expect(picker).toHaveValue('');
	await picker.selectOption('auto');
	await expect(page.locator('.graph .note')).toContainText('Double bottom');
	await page.goto('/chart/TEST?double=bottom');
	const box = page.locator('details').filter({ hasText: 'Pola chart' }).first();
	await expect(box).toContainText('2 saham');
	await expect(box).toContainText('4,60%');
	await expect(page.locator('.graph .note')).toContainText('Konfirmasi 77');
	await box.getByLabel('Periode deteksi').selectOption('forward');
	await expect(box).toContainText('0 konfirmasi');
	await box.getByLabel('Periode deteksi').selectOption('all');
	await box.getByLabel('Status pola').selectOption('invalid');
	await expect(box.getByRole('link', { name: /BBCA/ })).toHaveAttribute(
		'href',
		'/chart/BBCA?double=bottom'
	);
	await expect(box).toContainText('1 saham');
	await box.getByLabel(/Biaya pulang/).fill('1');
	await expect(box).toContainText('4,00%');
	await box.getByLabel(/Median transaksi/).selectOption('5000000000');
	await expect(box).toContainText('0 konfirmasi');
	await box.getByLabel('Pola di chart').selectOption({ label: 'Double top' });
	await expect(box).toContainText('Belum ada pola ini');
	await page.setViewportSize({ width: 390, height: 844 });
	await page.reload();
	await expect(box.getByLabel('Pola di chart')).toBeVisible();
	expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

for (const [kind, slug, collection] of [
	['Rectangle', 'rectangle', 'rectangles'],
	['Ascending triangle', 'ascending-triangle', 'triangles'],
	['Descending triangle', 'descending-triangle', 'triangles'],
	['Symmetrical triangle', 'symmetrical-triangle', 'triangles'],
	['Rising wedge', 'rising-wedge', 'wedges'],
	['Falling wedge', 'falling-wedge', 'wedges'],
	['Ascending channel', 'ascending-channel', 'channels'],
	['Descending channel', 'descending-channel', 'channels'],
	['Broadening formation', 'broadening-formation', 'broadenings']
] as const) {
	test(`${kind} menampilkan batas, filter dua arah dan hasil historis`, async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (err) => errors.push(err.message));
		const up = {
			kind,
			...(kind === 'Rectangle'
				? {}
				: {
						start_high:
							collection === 'broadenings'
								? 76
								: collection === 'channels'
									? kind === 'Ascending channel'
										? 74
										: 80
									: kind === 'Rising wedge'
										? 76
										: kind === 'Ascending triangle'
											? 77
											: 80,
						breakout_volume: 1.25,
						start_low:
							collection === 'broadenings'
								? 74
								: collection === 'channels'
									? kind === 'Ascending channel'
										? 70
										: 76
									: kind === 'Falling wedge'
										? 74
										: kind === 'Descending triangle'
											? 73
											: 70,
						end: '2026-12-15'
					}),
			low: 73,
			high: 77,
			start: '2026-12-01',
			points: [
				['2026-12-02', 73],
				['2026-12-05', 77],
				['2026-12-08', 73],
				['2026-12-11', 77]
			],
			detected: '2026-12-12',
			confirmed: '2026-12-15',
			changed: day,
			direction: 'up',
			state: 'failed',
			followed3: true,
			returns: { 5: 1.05 }
		};
		const down = { ...up, state: 'confirmed', direction: 'down', returns: { 5: 0.95 } };
		await page.route('**/api/screener/value*', (route) =>
			route.fulfill({
				headers,
				json: {
					price_date: day,
					rows: [],
					universe: [
						{ ...stock, [collection]: [up] },
						{ ...stock, code: 'BBCA', [collection]: [down] }
					]
				}
			})
		);
		await page.route('**/api/chart-tools/*', (route) =>
			route.fulfill({
				headers,
				json: { code: 'TEST', date: day, events: [], activity: [], [collection]: [up, down] }
			})
		);
		await page.goto('/chart/TEST?pattern=' + slug);
		const box = page.locator('details').filter({ hasText: 'Pola chart' }).first();
		await expect(box.getByLabel('Pola di chart')).toHaveValue(kind);
		await expect(page.locator('.graph .note')).toContainText('Support 73 · Resistance 77');
		await expect(box).toContainText('4 sentuhan');
		if (collection === 'wedges' || collection === 'channels' || collection === 'broadenings')
			await expect(box).toContainText('1,25×');
		await expect(box).toContainText('2 saham');
		await box.getByLabel('Arah tembus').selectOption('down');
		await expect(box).toContainText('1 saham');
		await expect(box.getByRole('link', { name: /BBCA/ })).toHaveAttribute(
			'href',
			'/chart/BBCA?pattern=' + slug
		);
		await expect(box).toContainText('-5,40%');
		await box.getByLabel('Arah tembus').selectOption('up');
		await expect(box).toContainText('4,60%');
		await box.getByLabel('Status pola').selectOption('failed');
		await expect(box.getByRole('link', { name: /TEST/ })).toBeVisible();
		await page.setViewportSize({ width: 390, height: 844 });
		await page.reload();
		await expect(box.getByLabel('Arah tembus')).toBeVisible();
		expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
		await page.getByRole('button', { name: 'Tutup alat', exact: true }).click();
		await expect(page.locator('.graph .note')).toContainText(kind);
		expect(errors).toEqual([]);
	});
}

for (const [kind, collection, inverse] of [
	['Head and shoulders', 'shoulders', false],
	['Inverse head and shoulders', 'shoulders', true],
	['Triple top', 'triples', false],
	['Triple bottom', 'triples', true],
	['Rounding top', 'roundings', false],
	['Rounding bottom', 'roundings', true]
] as const) {
	test(kind + ' menampilkan konfirmasi dan riwayat', async ({ page }) => {
		const slug = kind.toLowerCase().replaceAll(' ', '-');
		const triple = collection !== 'shoulders';
		const rounding = collection === 'roundings';
		const event = {
			kind,
			...(rounding ? { span: 20, depth_pct: 10 } : {}),
			points: (rounding ? [72, 76, 78, 76, 72] : [77, 72, triple ? 78 : 81, 73, 77]).map((v, i) => [
				'2026-12-' + String(1 + 3 * i).padStart(2, '0'),
				inverse ? 150 - v : v
			]),
			...(triple
				? { trigger: inverse ? 78 : 72, boundary: inverse ? 72 : 78, breakout_volume: 1.5 }
				: { neckline: inverse ? 76 : 74 }),
			end: day,
			confirmed: day,
			detected: '2026-12-15',
			changed: day,
			direction: inverse ? 'up' : 'down',
			state: 'confirmed',
			returns: { 5: 1.05 }
		};
		await page.route('**/api/screener/value*', (r) =>
			r.fulfill({
				headers,
				json: { price_date: day, rows: [], universe: [{ ...stock, [collection]: [event] }] }
			})
		);
		await page.route('**/api/chart-tools/*', (r) =>
			r.fulfill({
				headers,
				json: { code: 'TEST', date: day, events: [], activity: [], [collection]: [event] }
			})
		);
		await page.goto('/chart/TEST?pattern=' + slug);
		const box = page.locator('details').filter({ hasText: 'Pola chart' }).first();
		await expect(box.getByLabel('Pola di chart')).toHaveValue(kind);
		await expect(box).toContainText(triple ? 'Batas batal' : 'Bahu kanan');
		if (rounding) await expect(box).toContainText('20 sesi');
		await expect(box).toContainText('4,60%');
		await expect(box.getByRole('link', { name: /TEST/ })).toHaveAttribute(
			'href',
			'/chart/TEST?pattern=' + slug
		);
		await box.getByLabel('Status pola').selectOption('failed');
		await expect(box).toContainText('0 saham');
		await page.setViewportSize({ width: 390, height: 844 });
		expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
		await page.getByRole('button', { name: 'Tutup alat', exact: true }).click();
		await expect(page.locator('.graph .note')).toContainText(
			triple ? 'Konfirmasi ' + (inverse ? 78 : 72) : 'Neckline ' + (inverse ? 76 : 74)
		);
	});
}

for (const inverse of [false, true]) {
	const kind = inverse ? 'Inverted cup and handle' : 'Cup and handle';
	test(kind + ' menampilkan bibir cup dan riwayat', async ({ page }) => {
		const slug = inverse ? 'inverted-cup-and-handle' : 'cup-and-handle';
		const event = {
			kind,
			points: [80, 74, 70, 74, 80, 77].map((v, i) => [
				'2026-12-' + String(1 + 3 * i).padStart(2, '0'),
				inverse ? 150 - v : v
			]),
			rim: inverse ? 70 : 80,
			depth_pct: 12.5,
			breakout_volume: 1.5,
			end: day,
			confirmed: day,
			detected: '2026-12-16',
			changed: day,
			direction: inverse ? 'down' : 'up',
			state: 'confirmed',
			returns: { 5: 1.05 }
		};
		await page.route('**/api/screener/value*', (r) =>
			r.fulfill({
				headers,
				json: { price_date: day, rows: [], universe: [{ ...stock, cups: [event] }] }
			})
		);
		await page.route('**/api/chart-tools/*', (r) =>
			r.fulfill({
				headers,
				json: { code: 'TEST', date: day, events: [], activity: [], cups: [event] }
			})
		);
		await page.goto('/chart/TEST?pattern=' + slug);
		const box = page.locator('details').filter({ hasText: 'Pola chart' }).first();
		await expect(box.getByLabel('Pola di chart')).toHaveValue(kind);
		await expect(box).toContainText('Kedalaman');
		await expect(box).toContainText('4,60%');
		await expect(box.getByRole('link', { name: /TEST/ })).toHaveAttribute(
			'href',
			'/chart/TEST?pattern=' + slug
		);
		await box.getByLabel('Status pola').selectOption('failed');
		await expect(box).toContainText('0 saham');
		await page.setViewportSize({ width: 390, height: 844 });
		expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
		await page.getByRole('button', { name: 'Tutup alat', exact: true }).click();
		await expect(page.locator('.graph .note')).toContainText('Bibir cup ' + event.rim);
	});
}

for (const [kind, collection, bear] of [
	['Bull flag', 'flags', false],
	['Bear flag', 'flags', true],
	['Bullish pennant', 'pennants', false],
	['Bearish pennant', 'pennants', true]
] as const) {
	const pennant = collection === 'pennants';
	test(kind + ' menampilkan kanal, volume dan riwayat', async ({ page }) => {
		const slug = kind.toLowerCase().replace(' ', '-');
		const event = {
			kind,
			points: [
				['2026-12-01', bear ? 85 : 65],
				['2026-12-06', bear ? 70 : 80]
			],
			pole_pct: bear ? -17.65 : 23.08,
			breakout_volume: 1.5,
			start: '2026-12-07',
			start_high: pennant ? 80 : bear ? 74 : 80,
			start_low: pennant ? 70 : bear ? 70 : 76,
			high: 77,
			low: 73,
			end: '2026-12-15',
			confirmed: '2026-12-15',
			detected: '2026-12-11',
			changed: day,
			direction: bear ? 'down' : 'up',
			state: 'confirmed',
			returns: { 5: 1.05 }
		};
		await page.route('**/api/screener/value*', (r) =>
			r.fulfill({
				headers,
				json: { price_date: day, rows: [], universe: [{ ...stock, [collection]: [event] }] }
			})
		);
		await page.route('**/api/chart-tools/*', (r) =>
			r.fulfill({
				headers,
				json: { code: 'TEST', date: day, events: [], activity: [], [collection]: [event] }
			})
		);
		await page.goto('/chart/TEST?pattern=' + slug);
		const box = page.locator('details').filter({ hasText: 'Pola chart' }).first();
		await expect(box.getByLabel('Pola di chart')).toHaveValue(kind);
		await expect(box).toContainText('Tiang');
		if (pennant) await expect(box).toContainText('Konsolidasi sejak');
		await expect(box).toContainText('1,50×');
		await expect(box).toContainText('4,60%');
		await expect(box.getByRole('link', { name: /TEST/ })).toHaveAttribute(
			'href',
			'/chart/TEST?pattern=' + slug
		);
		await box.getByLabel('Status pola').selectOption('invalid');
		await expect(box).toContainText('0 saham');
		await page.setViewportSize({ width: 390, height: 844 });
		expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
		await page.getByRole('button', { name: 'Tutup alat', exact: true }).click();
		await expect(page.locator('.graph .note')).toContainText(kind + ' · Support 73');
	});
}

test('20 formasi baru di radar dan chart', async ({ page }) => {
	const kinds = [
		'Diamond top',
		'Diamond bottom',
		'Adam and Eve top',
		'Adam and Eve bottom',
		'Eve and Adam top',
		'Eve and Adam bottom',
		'VCP',
		'Darvas Box',
		'Bullish Quasimodo',
		'Bearish Quasimodo',
		'Bullish Gartley',
		'Bearish Gartley',
		'Bullish Bat',
		'Bearish Bat',
		'Bullish Butterfly',
		'Bearish Butterfly',
		'Bullish Crab',
		'Bearish Crab',
		'Bullish Shark',
		'Bearish Shark'
	];
	const formations = kinds.map((kind, i) => {
		const down = kind.endsWith('top') || kind.startsWith('Bearish');
		return {
			kind,
			expected: down ? 'down' : 'up',
			points: (kind === 'Darvas Box' ? [78, 72] : [74, 77, 72, 78, 73, 76]).map((v, j) => [
				'2026-12-' + String(1 + 2 * j).padStart(2, '0'),
				v
			]),
			trigger: down ? 72 : 78,
			boundary: down ? 78 : 72,
			end: day,
			detected: '2026-12-15',
			changed: day,
			state: 'detected',
			...(i >= 10
				? { ratios: [0.618, 0.5, 1.54, 0.786] }
				: kind === 'VCP'
					? { drops: [0.12, 0.08, 0.04] }
					: {})
		};
	});
	await page.route('**/api/screener/value*', (r) =>
		r.fulfill({
			headers,
			json: { price_date: day, rows: [], universe: [{ ...stock, formations }] }
		})
	);
	await page.route('**/api/chart-tools/*', (r) =>
		r.fulfill({ headers, json: { code: 'TEST', date: day, events: [], activity: [], formations } })
	);
	await page.goto('/chart/TEST?pattern=diamond-top');
	const box = page.locator('details').filter({ hasText: 'Pola chart' }).first();
	await expect(box.getByLabel('Pola di chart')).toHaveValue(kinds[0]);
	for (const kind of kinds) {
		await box.getByLabel('Pola di chart').selectOption(kind);
		await expect(page.locator('.graph .note')).toContainText(kind);
		await expect(box.getByRole('link', { name: /TEST/ })).toHaveAttribute(
			'href',
			'/chart/TEST?pattern=' + kind.toLowerCase().replaceAll(' ', '-')
		);
		if (kind === 'VCP') await expect(box).toContainText('12,00%');
	}
	await expect(box).toContainText('XA/0X');
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('peringkat pola menyaring sampel, mengurutkan dan memilih pola', async ({ page }) => {
	await page.route('**/api/screener/pattern-ranking*', (r) =>
		r.fulfill({
			headers,
			json: {
				date: day,
				start: '2026-09-30',
				stocks: 90,
				rows: [
					{ kind: 'VCP', n: 25, wins: 10, mean: 3, bars: 10, stocks: 20 },
					{ kind: 'Rectangle', n: 40, wins: 32, mean: 2, bars: 10, stocks: 28 },
					{ kind: 'Diamond top', n: 2, wins: 2, mean: 10, bars: 10, stocks: 2 }
				]
			}
		})
	);
	await page.goto('/chart/TEST?pattern=vcp');
	const panel = page
		.locator('details')
		.filter({ has: page.getByText('Peringkat kinerja pola', { exact: true }) })
		.last();
	await panel.locator('summary').click();
	const first = panel.getByRole('button').first();
	await expect(first).toContainText('VCP');
	await panel.getByLabel('Urutkan peringkat').selectOption('wins');
	await expect(first).toContainText('Rectangle');
	await panel.getByLabel('Periode').selectOption('5');
	await expect(panel).toContainText('Tidak ada pola');
	await panel.getByLabel('Periode').selectOption('10');
	await panel.getByLabel('Min. kejadian').selectOption('1');
	await expect(first).toContainText('Diamond top');
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
	await first.click();
	await expect(page.getByLabel('Pola di chart')).toHaveValue('Diamond top');
});

test('backtesting pola mengirim parameter dan menampilkan transaksi', async ({ page }) => {
	await page.route('**/api/screener/pattern-backtest?*', (r) => {
		const params = new URL(r.request().url()).searchParams;
		expect(params.get('kind')).toBe('VCP');
		expect(params.get('stop')).toBe('7');
		return r.fulfill({
			headers,
			json: {
				date: day,
				start: '2026-09-30',
				stocks: 90,
				signals: 3,
				capital: 10000000,
				equity: 11000000,
				ihsg: 10300000,
				matched: 1,
				matched_equity: 11000000,
				drawdown: 0,
				win_rate: 100,
				expectancy: 10,
				holding: 3,
				profit_factor: null,
				skipped: 2,
				trades: [
					{
						code: 'TEST',
						entry: '2026-12-14',
						exit: '2026-12-16',
						holding: 3,
						equity: 11000000,
						ihsg: 10300000,
						matched: 1,
						matched_equity: 11000000,
						net: 10,
						reason: 'target'
					}
				]
			}
		});
	});
	await page.goto('/chart/TEST?pattern=vcp');
	const panel = page.getByText('Advanced Pattern Backtesting', { exact: true }).locator('..');
	await panel.locator('summary').click();
	await panel.getByLabel('Stop loss (%)').fill('7');
	await panel.getByRole('button', { name: 'Jalankan simulasi' }).click();
	await expect(panel.getByText('Rp 11.000.000', { exact: true })).toBeVisible();
	await expect(panel.getByRole('region', { name: 'Riwayat transaksi' })).toContainText(
		'Take profit'
	);
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('riset pola lanjutan menampilkan skor, regime, timeframe, alert, siklus dan walk-forward', async ({
	page
}) => {
	const research = {
		scores: [
			{
				kind: 'VCP',
				state: 'confirmed',
				score: 75,
				coverage: 85,
				side: 'up',
				parts: [['Volume relatif', 20, 20]]
			}
		],
		regime: 'sideways',
		by_regime: [{ kind: 'VCP', regime: 'sideways', n: 6, mean: 2, wins: 4 }],
		timeframe: {
			weekly: [{ kind: 'VCP', changed: day, direction: 'up', state: 'confirmed' }],
			monthly: []
		},
		alerts: [{ kind: 'VCP', date: day, status: 'failed' }],
		cycles: [{ pivot: 'low', as_of: day, samples: 4, interval: 13, elapsed: 5, remaining: 8 }],
		folds: [
			{
				start: '2026-10-01',
				end: day,
				kind: 'VCP',
				train_n: 5,
				train_mean: 2,
				n: 2,
				mean: -1,
				wins: 1
			}
		]
	};
	await page.route('**/api/chart-tools/*', (r) =>
		r.fulfill({
			headers,
			json: { code: 'TEST', date: day, events: [], activity: [], pattern_lab: research }
		})
	);
	await page.goto('/chart/TEST?pattern=vcp');
	const panel = page.getByText('Riset pola lanjutan', { exact: true }).locator('..');
	await panel.locator(':scope > summary').click();
	await expect(panel.getByText('Volume relatif', { exact: true })).toBeVisible();
	for (const label of [
		'Market Regime Filter',
		'Multi-Timeframe Analysis',
		'Pattern Alert dan False Breakout',
		'Time Cycle Analysis',
		'Walk-Forward Validation'
	])
		await panel.getByText(label, { exact: true }).click();
	await expect(panel).toContainText('Searah');
	await expect(panel).toContainText('Breakout gagal');
	await expect(panel).toContainText('Perkiraan 8,00 bar lagi');
	await expect(panel).toContainText('Uji -1,00%');
	await panel.getByLabel('Kondisi IHSG').selectOption('bearish');
	await expect(panel).toContainText('Belum ada hasil untuk filter ini');
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('Smart Stock Ranking dan kalibrasi historis', async ({ page }) => {
	await page.route('**/api/screener/smart-ranking*', (r) =>
		r.fulfill({
			headers,
			json: {
				date: day,
				start: '2026-09-20',
				split: '2026-11-19',
				stocks: 10,
				rows: ['momentum', 'flow', 'value', 'breakout', 'reversal', 'confluence'].map(
					(category) => ({
						category,
						code: category === 'momentum' ? 'BBCA' : 'TEST',
						name: 'Emiten',
						sector: 'Energi',
						metric: 75,
						pattern: 'Double bottom',
						detail: 10
					})
				),
				calibration: [
					{ side: 'up', bars: 10, bucket: 60, test: true, n: 10, wins: 7, stocks: 8, mean: 2 }
				]
			}
		})
	);
	await page.goto('/');
	await page.getByRole('button', { name: 'Smart Stock Ranking', exact: true }).click();
	const panel = page.getByRole('region', { name: 'Smart Stock Ranking' });
	await expect(panel.locator('.issuer img')).toBeVisible();
	await panel.getByLabel('Kategori').selectOption('confluence');
	await expect(
		panel.locator('.issuer').first().locator('img, [aria-hidden=true]').first()
	).toBeVisible();
	await expect(panel.getByRole('link', { name: /TEST/ })).toHaveAttribute(
		'href',
		'/chart/TEST?double=bottom'
	);
	await panel.getByRole('button', { name: 'Historical Signal Calibration' }).click();
	await expect(panel).toContainText('70,00% positif');
	await panel.getByLabel('Arah pola').selectOption('down');
	await expect(panel).toContainText('Belum ada hasil');
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('Market Breadth memakai data screener dan menangani pembanding kosong', async ({ page }) => {
	const universe = [
		{ ...stock, value: 100, close: 75, resistance: 75, support: 60 },
		{ ...stock, code: 'FLAT', value: 200, change: 0 },
		{ ...stock, code: 'DOWN', sector: 'Bank', value: 300, change: -2 },
		{ ...stock, code: 'NONE', sector: 'Bank', value: 400, change: null }
	];
	await page.route('**/api/screener/value*', (r) =>
		r.fulfill({
			headers,
			json: { price_date: day, stock_count: 4, rows: [], universe, sectors: ['Energy', 'Bank'] }
		})
	);
	await page.goto('/');
	await page.getByRole('button', { name: 'Market Breadth', exact: true }).click();
	const panel = page.getByRole('region', { name: 'Market Breadth Dashboard' });
	await expect(panel).toContainText('33,33%');
	await expect(panel).toContainText('Rp 600');
	await expect(panel).toContainText('1 saham tanpa harga pembanding');
	await panel.getByRole('button', { name: /Energy/ }).dblclick();
	await expect(panel.getByRole('heading', { name: 'Market Breadth · Energy' })).toBeVisible();
	await expect(panel).toContainText('50,00%');
	await expect(panel).toContainText('Rasio naik / turun–');
	await expect(panel).toContainText('Rp 300');
	await panel.getByRole('button', { name: 'Tampilkan semua sektor' }).click();
	await expect(panel).toContainText('33,33%');
	await panel.getByLabel('Sektor breadth').selectOption({ label: 'Bank' });
	await expect(panel).toContainText('0,00%');
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('pintasan toolbar membuka pola, modul dan indikator', async ({ page }) => {
	await page.goto('/chart/TEST');
	const picker = page.getByLabel('Pilih pola langsung');
	await expect(picker.locator('option')).toHaveCount(45);
	await picker.selectOption('Darvas Box');
	await expect(page.getByLabel('Pola di chart')).toHaveValue('Darvas Box');
	const shortcut = page.getByLabel('Pintasan alat chart');
	await shortcut.selectOption({ label: 'Smart Money' });
	await expect(page.getByRole('button', { name: /^Smart Money/ })).toHaveAttribute(
		'aria-expanded',
		'true'
	);
	await page.getByRole('button', { name: 'Tutup alat', exact: true }).click();
	await page.setViewportSize({ width: 390, height: 844 });
	await shortcut.selectOption('indicators');
	await expect(page.getByRole('switch', { name: 'RSI 14' })).toBeInViewport();
	await shortcut.selectOption('patterns');
	await expect(page.getByLabel('Pola di chart')).toBeInViewport();
	await picker.selectOption('');
	await expect(picker).toHaveValue('');
});

test('Sector Rotation membandingkan dua periode dan menyaring fase', async ({ page }) => {
	const rows = [
		{
			sector: 'Energy',
			current: 2,
			previous: 1,
			flow_count: 0,
			flow: null,
			previous_flow: null,
			count: 1
		},
		{
			sector: 'Bank',
			current: -2,
			previous: -1,
			flow_count: 1,
			flow: 10,
			previous_flow: 20,
			count: 1
		}
	];
	const rotation = [5, 10, 20].map((span) => ({
		span,
		start: '2026-10-01',
		middle: '2026-11-01',
		current: 0,
		previous: 0,
		count: 2,
		rows
	}));
	await page.route('**/api/screener/value*', (r) =>
		r.fulfill({
			headers,
			json: { price_date: day, stock_count: 2, rows: [], universe: [], sectors: [], rotation }
		})
	);
	await page.goto('/');
	await page.getByRole('button', { name: 'Sector Rotation', exact: true }).click();
	const panel = page.getByRole('region', { name: 'Sector Rotation Radar' });
	await expect(panel.locator('article').first()).toContainText('Energy');
	await panel.getByRole('button', { name: 'Tertinggal 1' }).click();
	await expect(panel.locator('article')).toHaveCount(1);
	await panel.getByRole('button', { name: 'Semua 2' }).click();
	await panel.getByLabel('Urutkan').selectOption('flow');
	await expect(panel.locator('article').first()).toContainText('Bank');
	await panel.getByLabel('Periode').selectOption('20');
	await page.setViewportSize({ width: 390, height: 844 });
	expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('Relative Strength menghitung selisih dan menyaring tanpa ambil ulang', async ({ page }) => {
	const universe = ['AAAA', 'BBBB', 'CCCC'].map((code, i) => ({
		...stock,
		code,
		sector: i === 2 ? 'Bank' : 'Energy'
	}));
	let calls = 0;
	await page.route('**/api/screener/value*', (r) =>
		r.fulfill({
			headers,
			json: { price_date: day, stock_count: 3, rows: [], universe, sectors: [] }
		})
	);
	await page.route('**/api/screener/relative-strength*', (r) => {
		calls++;
		return r.fulfill({
			headers,
			json: {
				date: day,
				periods: [5, 20].map((span) => ({
					span,
					start: '2026-10-01',
					ihsg: span === 5 ? null : 3,
					returns: { AAAA: 6, BBBB: 2, CCCC: 9 }
				}))
			}
		});
	});
	await page.goto('/');
	await page.getByRole('button', { name: 'Relative Strength', exact: true }).click();
	const panel = page.getByRole('region', { name: 'Relative Strength Ranking' });
	await expect(panel.getByRole('link').first()).toContainText('CCCC');
	await panel.getByLabel('Unggul atas IHSG dan sektor').check();
	await expect(panel.getByRole('link')).toHaveCount(1);
	await expect(panel.getByRole('link')).toContainText('+3,00 pp');
	await expect(panel.getByRole('link')).toContainText('+2,00 pp');
	await panel.getByLabel('Periode').selectOption('5');
	await expect(panel.getByRole('link')).toHaveCount(3);
	await expect(panel.getByLabel('Unggul atas IHSG dan sektor')).toBeDisabled();
	expect(calls).toBe(1);
});

test('Smart Auto mengatur chart tanpa request radar tambahan', async ({ page }) => {
	const calls: string[] = [];
	page.on('request', (r) => {
		const url = r.url();
		if (url.includes('/api/chart-tools/') || url.includes('/api/smart-money/patterns'))
			calls.push(url);
	});
	await page.goto('/chart/TEST');
	const mode = page.getByLabel('Mode tampilan chart');
	const summary = page.getByRole('region', { name: 'Ringkasan Smart Auto' });
	await expect(mode).toHaveValue('smart');
	await expect(summary).toContainText('Chart Insight');
	await expect(summary).toContainText('Confluence');
	await expect(summary).toContainText('Proyeksi +5 sesi');
	expect(calls).toHaveLength(1);
	await mode.selectOption('clean');
	await expect(summary).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'RSI', exact: true })).toHaveAttribute(
		'aria-pressed',
		'false'
	);
	await page.reload();
	await expect(mode).toHaveValue('clean');
	await page.getByRole('button', { name: 'RSI', exact: true }).click();
	await expect(mode).toHaveValue('custom');
	await expect(page.getByRole('button', { name: 'RSI', exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await mode.selectOption('full');
	await expect(page.locator('.legend')).toContainText('Radar EOD');
	await mode.selectOption('smart');
	await expect(summary).toContainText('Proyeksi');
});

test('Dynamic Chart Overlay memberi ruang pada label dan garis prioritas', () => {
	const levels = [
		{ price: 885, title: 'S20', priority: 60, y: 81 },
		{ price: 885, title: 'SL', priority: 90, y: 81 },
		{ price: 890, title: '78,6%', priority: 20, y: 97 },
		{ price: 910, title: 'R20', priority: 60, y: 122 },
		{ price: 930, title: 'TP1', priority: 90, y: 148 },
		{ price: 950, title: 'Garis', priority: 100, y: 171 }
	];
	const desktop = layoutLevels(levels, 220, 1440, 122);
	expect(desktop.map((level) => level.axisLabelVisible)).toEqual([
		false,
		true,
		false,
		false,
		true,
		true
	]);
	expect(desktop[0].lineVisible).toBe(false);
	expect(desktop[2].lineVisible).toBe(true);
	const mobile = layoutLevels(levels, 220, 390, 122);
	expect(mobile.map((level) => level.title)).toEqual(['', 'SL', '', '', 'TP1', 'Garis']);
	const zoomed = layoutLevels(
		levels.map((level) => ({ ...level, y: level.y * 2 })),
		420,
		1440,
		244
	);
	expect(zoomed[2].title).toBe('78,6%');
	expect(
		layoutLevels([{ price: 885, title: 'SL', priority: 90, y: 3 }], 200, 390, null)[0]
			.axisLabelVisible
	).toBe(false);
});
