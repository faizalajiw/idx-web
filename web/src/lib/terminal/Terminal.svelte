<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { goto, afterNavigate } from '$app/navigation';
	import {
		PanelLeft,
		UserRound,
		LogOut,
		Search,
		Settings2,
		Bookmark,
		BookOpen,
		NotebookPen,
		ChartCandlestick,
		ScanSearch,
		Terminal,
		X,
		FlaskConical,
		RefreshCw
	} from '@lucide/svelte';
	import { useMarketOverview, useMarketLeaders } from '#lib/hooks.svelte.ts';
	import { ApiError, fetcher } from '#lib/api.ts';
	import { fmtDateStr, fmtNum, trendClass } from '#lib/format.ts';
	import { initResearch, percent, chartUrl, read, save } from './research.svelte.ts';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import FibSettings from './FibSettings.svelte';
	import CommandPalette from '#lib/components/CommandPalette.svelte';
	import MarketRail from './MarketRail.svelte';
	let { children }: { children: Snippet } = $props();
	const lab = initResearch(),
		market = useMarketOverview(),
		leaders = useMarketLeaders('value', 12);
	const index = $derived(market.data?.index);
	const chart = $derived(
		chartUrl(lab.recent[0] ?? (lab.ready ? lab.query.data?.rows[0]?.code : undefined) ?? 'BBCA')
	);
	const links = $derived([
		['Screener', '/', ScanSearch],
		['Chart', chart, ChartCandlestick],
		['Watchlist', '/pantau', Bookmark],
		['Paper Trading', '/paper', NotebookPen],
		['Academy', '/academy', BookOpen]
	] as const);
	let collapsed = $state(read('collapsed', false)),
		width = $state(read('rail', 262)),
		drawer = $state(false);
	let settings: HTMLDialogElement, help: HTMLDialogElement, command: HTMLInputElement;
	let account = $state<Promise<string | null>>();

	function logout() {
		const url = new URL('/cdn-cgi/access/logout', window.location.origin);
		url.searchParams.set('returnTo', window.location.origin + '/');
		window.location.replace(url.href);
	}

	function loadAccount() {
		account = fetcher<{ email: string | null }>('/api/account')
			.then(({ email }) => email)
			.catch((error: unknown) => {
				if (error instanceof ApiError && error.status === 401) return null;
				throw error;
			});
	}

	let input = $state(''),
		error = $state(''),
		clock = $state('');
	let viewportWidth = $state<number>();
	const mobile = $derived((viewportWidth ?? 0) < 1100);
	const railOpen = $derived(mobile ? drawer : !collapsed);
	const today = new Intl.DateTimeFormat('id-ID', {
		timeZone: 'Asia/Jakarta',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hourCycle: 'h23'
	});
	onMount(() => {
		loadAccount();
		clock = today.format(new Date());
		const timer = setInterval(() => (clock = today.format(new Date())), 1000);
		return () => clearInterval(timer);
	});
	afterNavigate(() => {
		drawer = false;
		error = '';
		input = '';
	});
	function palette() {
		window.dispatchEvent(new Event('ml:palette'));
	}
	function toggle() {
		if (mobile) drawer = !drawer;
		else {
			collapsed = !collapsed;
			save('collapsed', collapsed);
		}
	}
	function refresh() {
		void lab.query.mutate();
		void lab.fresh.mutate();
		void market.mutate();
		void leaders.mutate();
	}
	function execute() {
		const cmd = input.trim().toUpperCase().replace(/\s+/g, ' ');
		error = '';
		if (cmd === 'HELP') {
			help.showModal();
			return;
		}
		const targets: Record<string, string> = {
			SCREEN: '/',
			WATCH: '/pantau',
			CHART: chart,
			MARKET: '/pasar'
		};
		const [code, action] = cmd.split(' ');
		if (Object.hasOwn(targets, cmd)) goto(targets[cmd]);
		else if (/^[A-Z0-9]{4}( (FIB|CHART))?$/.test(cmd) && lab.byCode.has(code))
			goto(chartUrl(code) + (action === 'FIB' ? '?fib=1' : ''));
		else {
			error = 'Kode atau perintah tidak ditemukan. Ketik HELP.';
			return;
		}
		command.blur();
		input = '';
	}
	function keys(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			drawer = false;
			error = '';
			input = '';
			command?.blur();
			return;
		}
		if (
			e.metaKey ||
			e.altKey ||
			e.ctrlKey ||
			e.target instanceof HTMLInputElement ||
			e.target instanceof HTMLTextAreaElement ||
			e.target instanceof HTMLSelectElement ||
			document.querySelector('dialog[open],[role="dialog"]')
		)
			return;
		if (e.key === '/') {
			e.preventDefault();
			if (mobile) palette();
			else command.focus();
		}
	}
</script>

<svelte:window onkeydown={keys} bind:innerWidth={viewportWidth} />
<div
	class="terminal"
	class:chart-page={page.url.pathname.startsWith('/chart/')}
	class:viewport-page={page.url.pathname === '/' ||
		page.url.pathname.startsWith('/chart/') ||
		page.url.pathname === '/pantau'}
	style:--rail={width + 'px'}
>
	<header class="ml-header">
		<button class="ml-icon" aria-label="Panel pasar" aria-expanded={railOpen} onclick={toggle}
			><PanelLeft size={18} /></button
		>
		<a href="/" class="ml-brand" aria-label="Market Labs"
			><FlaskConical size={22} /><span>Market Labs</span></a
		>
		<nav aria-label="Navigasi utama">
			{#each links as [label, href, Icon] (label)}
				<a
					{href}
					aria-current={href === page.url.pathname ||
					(label === 'Chart' && page.url.pathname.startsWith('/chart/'))
						? 'page'
						: undefined}><Icon size={17} />{label}</a
				>
			{/each}
		</nav>
		<button class="ml-search" onclick={palette} aria-label="Cari saham atau halaman"
			><Search size={16} /><span>Cari saham, emiten, halaman…</span><kbd>Ctrl K</kbd></button
		>
		<span class="ml-state" class:text-warn={lab.fresh.data?.withhold} title={lab.fresh.data?.reason}
			>IDX · {lab.fresh.data?.withhold ? 'Data tertunda' : 'EOD'}
			{fmtDateStr(lab.fresh.data?.panel_latest)}</span
		>
		<time class="ml-num">{clock} WIB</time>
		<button
			class="ml-icon"
			aria-label="Perbarui data"
			title="Perbarui data"
			onclick={refresh}
			disabled={lab.query.isValidating}
			><RefreshCw size={16} class={lab.query.isValidating ? 'animate-spin' : ''} /></button
		>
		<button class="ml-icon" aria-label="Pengaturan" onclick={() => settings.showModal()}
			><Settings2 size={18} /></button
		>
		<button
			class="ml-icon ml-profile-trigger"
			aria-label="Profil saya"
			title="Profil saya"
			popovertarget="ml-profile"
		>
			<span aria-hidden="true">
				{#await account then email}
					{#if email}{Array.from(email)[0].toUpperCase()}{:else}<UserRound size={17} />{/if}
				{:catch}
					<UserRound size={17} />
				{/await}
			</span>
		</button>
		<section id="ml-profile" popover="auto" class="ml-account" aria-labelledby="ml-account-title">
			<h2 id="ml-account-title">Akun aktif</h2>
			{#await account}
				<p role="status" class="text-muted">Memuat akun…</p>
			{:then email}
				<p class={email ? '' : 'text-muted'}>{email ?? 'Belum masuk.'}</p>
				{#if email}
					<button class="ml-logout" onclick={logout}><LogOut size={16} />Keluar</button>
				{/if}
			{:catch}
				<p role="status" class="text-muted">Info akun gagal dimuat.</p>
				<button class="ml-account-retry" onclick={loadAccount}>Coba lagi</button>
			{/await}
		</section>
	</header>
	<div class="ml-tape ml-num">
		{#if index}<span class="ml-tape-index" title={'IHSG ' + (index.captured_at ?? '')}
				><b>IHSG</b>
				{fmtNum(index.current ?? index.close, 2)}
				<span class={trendClass(index.percent)}>{percent(index.percent)}</span>
				{#if index.captured_at?.slice(0, 10) !== lab.fresh.data?.panel_latest}<small
						class="text-warn">{fmtDateStr(index.captured_at)}</small
					>{/if}</span
			>{/if}
		{#each leaders.data?.rows ?? [] as item (item.code)}<a href={chartUrl(item.code)}
				><b>{item.code}</b>{fmtNum(item.close)}<span class={trendClass(item.percent)}
					>{percent(item.percent)}</span
				></a
			>{/each}
	</div>
	{#if lab.message}<div class="ml-alert" role="alert">
			{lab.message}<button onclick={() => (lab.message = '')}>Tutup</button>
		</div>{/if}
	<div class="ml-desk" class:collapsed>
		{#if mobile && drawer}<button
				class="ml-shade"
				aria-label="Tutup panel"
				onclick={() => (drawer = false)}
			></button>{/if}
		<aside class="ml-rail" class:drawer aria-label="Ringkasan pasar">
			<MarketRail {market} {leaders} open={railOpen} />
		</aside>
		<div
			class="ml-work"
			class:screener={page.url.pathname === '/'}
			class:primary={page.url.pathname === '/' ||
				page.url.pathname.startsWith('/chart/') ||
				page.url.pathname === '/pantau'}
		>
			{@render children()}
		</div>
	</div>
	<form
		class="ml-cmd"
		onsubmit={(e) => {
			e.preventDefault();
			execute();
		}}
	>
		<Terminal size={16} /><input
			bind:this={command}
			bind:value={input}
			oninput={() => (error = '')}
			aria-label="Perintah"
			placeholder="Perintah…  BBCA FIB  ·  SCREEN  ·  WATCH  ·  HELP"
		/>
		{#if error}<span role="alert" class="text-warn">{error}</span>{/if}
		<span><kbd>/</kbd> fokus</span><span><kbd>Enter</kbd> jalankan</span><button
			type="button"
			onclick={() => help.showModal()}>Bantuan</button
		>
	</form>
	<dialog class="ml-dialog" bind:this={settings}>
		<header>
			Pengaturan<button class="ml-icon" aria-label="Tutup" onclick={() => settings.close()}
				><X size={17} /></button
			>
		</header>
		<div class="ml-fields">
			<label>Tema<ThemeToggle /></label><label
				>Lebar panel pasar · {width}px<input
					type="range"
					min="230"
					max="340"
					bind:value={width}
					onchange={() => save('rail', width)}
				/></label
			><FibSettings />
		</div>
		<p class="text-muted">Zona dan periode swing berlaku untuk screener dan chart.</p>
	</dialog>
	<dialog class="ml-dialog" bind:this={help}>
		<header>
			Perintah terminal<button class="ml-icon" aria-label="Tutup" onclick={() => help.close()}
				><X size={17} /></button
			>
		</header>
		{#each [['BBCA', 'Buka riset dan grafik'], ['BBCA CHART', 'Grafik harian'], ['BBCA FIB', 'Grafik dengan Fibonacci'], ['SCREEN', 'Screener'], ['WATCH', 'Watchlist'], ['Ctrl + K', 'Cari emiten atau halaman'], ['F', 'Layar penuh pada chart'], ['Esc', 'Tutup panel']] as pair (pair[0])}
			<p class="flex justify-between py-1"><kbd>{pair[0]}</kbd>{pair[1]}</p>{/each}
	</dialog>
</div>

<CommandPalette />
