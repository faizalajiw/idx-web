<script lang="ts">
	import guide from '#lib/academy/guide.json';

	let query = $state('');
	const matches = $derived(
		guide.chapters.filter(({ title, concept, use }) =>
			[title, concept, use].join(' ').toLowerCase().includes(query.trim().toLowerCase())
		)
	);
</script>

<svelte:head>
	<title>Buku Pedoman | Market Labs</title>
	<meta name="description" content={guide.intro} />
</svelte:head>

<main class="academy ml-panel" id="awal">
	<header>
		<div>
			<p class="edition">{guide.edition}</p>
			<h1>{guide.title}</h1>
			<p>{guide.intro}</p>
		</div>
		<a class="ml-btn" href="/buku-pedoman-market-labs.pdf" download>Unduh PDF</a>
	</header>

	<div class="book">
		<nav aria-label="Daftar bab" id="daftar-bab">
			<h2>Daftar bab</h2>
			<label for="cari-bab">Cari topik</label>
			<input id="cari-bab" type="search" bind:value={query} placeholder="Contoh: Fibonacci" />
			{#if matches.length}
				<ul>
					{#each matches as chapter (chapter.id)}
						<li><a href={'#' + chapter.id}>{chapter.title}</a></li>
					{/each}
				</ul>
			{:else}
				<p role="status">Topik tidak ditemukan.</p>
			{/if}
		</nav>

		<div class="chapters">
			{#each guide.chapters as chapter, i (chapter.id)}
				<section id={chapter.id} aria-labelledby={'judul-' + chapter.id}>
					<p class="chapter-number">Bab {i + 1}</p>
					<h2 id={'judul-' + chapter.id}>{chapter.title}</h2>
					<p>{chapter.concept}</p>
					<h3>Cara membaca</h3>
					<p>{chapter.use}</p>
					<div class="example">
						<h3>{['support', 'ihsg'].includes(chapter.id) ? 'Hasil backtest lokal' : 'Contoh'}</h3>
						<p>{chapter.example}</p>
						{#if chapter.id === 'fibonacci'}
							<figure aria-label="Skala harga contoh Fibonacci">
								{#each guide.fibonacciExample as point (point.label)}
									<div class="level">
										<span>{point.label}</span>
										<strong>{point.price}</strong>
										<span class="scale" aria-hidden="true">
											<span style:left={point.level + '%'}></span>
										</span>
									</div>
								{/each}
							</figure>
						{/if}
					</div>
					<a class="contents-link" href="#daftar-bab">Daftar bab</a>
				</section>
			{/each}
			<section aria-labelledby="sumber">
				<h2 id="sumber">Referensi</h2>
				<ul>
					{#each guide.sources as source (source.url)}
						<li><a href={source.url}>{source.label}</a></li>
					{/each}
				</ul>
			</section>
		</div>
	</div>
</main>

<style>
	.academy {
		height: 100%;
		overflow: auto;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		padding-inline: clamp(0.75rem, 2vw, 1.5rem);
		color: var(--fg);
	}
	header {
		display: flex;
		align-items: end;
		justify-content: space-between;
		gap: 1rem;
		padding: 1.2rem 0 1.4rem;
		border-bottom: 1px solid var(--border);
	}
	header p {
		margin: 0;
	}
	header .edition,
	.chapter-number {
		color: var(--fg-muted);
		font-size: 0.82rem;
	}
	.academy header h1 {
		font-size: clamp(1.7rem, 4vw, 2.8rem);
		line-height: 1.15;
		margin: 0.3rem 0 0.6rem;
	}
	.book {
		display: grid;
		grid-template-columns: minmax(12rem, 15rem) minmax(0, 1fr);
		gap: clamp(1.25rem, 4vw, 3.5rem);
	}
	nav {
		position: sticky;
		top: 0;
		align-self: start;
		max-height: calc(100dvh - 6rem);
		overflow: auto;
		padding-block: 1.3rem;
	}
	nav h2 {
		margin: 0 0 0.65rem;
		font-size: 1rem;
	}
	nav label {
		display: block;
		margin-bottom: 0.25rem;
		font-size: 0.85rem;
	}
	nav input {
		width: 100%;
		padding: 0.55rem 0.65rem;
		border: 1px solid var(--fg-muted);
		border-radius: 5px;
		background: var(--bg-elev);
	}
	nav ul {
		list-style: none;
		padding: 0;
		margin: 0.6rem 0 0;
	}
	nav a,
	.contents-link {
		display: flex;
		align-items: center;
		min-height: 2.15rem;
	}
	a {
		color: var(--mint);
		text-decoration: underline;
		text-underline-offset: 0.18em;
	}
	a:focus-visible,
	input:focus-visible {
		outline: 2px solid var(--mint);
		outline-offset: 2px;
	}
	header a {
		flex-shrink: 0;
		text-decoration: none;
		min-height: 44px;
	}
	.chapters {
		max-width: 72ch;
		min-width: 0;
	}
	section {
		border-bottom: 1px solid var(--border);
		padding: 1.6rem 0 1.8rem;
		scroll-margin-top: 4.5rem;
	}
	section .chapter-number {
		margin: 0 0 0.15rem;
	}
	section h2 {
		margin: 0 0 0.75rem;
		font-size: clamp(1.35rem, 3vw, 1.75rem);
		line-height: 1.2;
	}
	section h3 {
		margin: 0 0 0.35rem;
		font-size: 0.95rem;
	}
	section p {
		margin: 0 0 1rem;
		line-height: 1.65;
	}
	.example {
		background: var(--bg-elev);
		padding: 0.75rem 1rem;
		margin-block: 0.5rem;
	}
	.example p {
		margin: 0;
	}
	figure {
		margin: 0.75rem 0 0;
		font-size: 0.82rem;
	}
	.level {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 6rem minmax(3rem, 1fr);
		gap: 0.5rem;
		align-items: center;
		padding: 0.25rem 0;
	}
	.level strong {
		text-align: right;
	}
	.scale {
		position: relative;
		height: 2px;
		margin-inline: 5px;
		background: var(--fg-muted);
	}
	.scale span {
		position: absolute;
		top: 50%;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--mint);
		transform: translate(-50%, -50%);
	}
	@media (max-width: 760px) {
		header {
			align-items: start;
			flex-direction: column;
		}
		.book {
			display: block;
		}
		nav {
			position: static;
			max-height: none;
			overflow: visible;
			border-bottom: 1px solid var(--border);
		}
		nav input,
		nav a,
		.contents-link {
			min-height: 44px;
		}
		nav input {
			font-size: 16px;
		}
		nav ul {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0 0.7rem;
		}
	}
</style>
