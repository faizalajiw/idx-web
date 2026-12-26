<script lang="ts">
	import { onMount } from 'svelte';
	import { NotebookPen, X } from '@lucide/svelte';
	import { read, save } from './research.svelte.ts';

	let { code }: { code: string } = $props();
	const key = $derived('stock-note:' + code);
	let dialog: HTMLDialogElement;
	let saved = $state('');
	let draft = $state('');
	let confirmDiscard = $state(false);
	let error = $state('');
	const dirty = $derived(draft !== saved);

	onMount(() => {
		saved = read<string>(key, '');
	});

	function openNote() {
		saved = read<string>(key, '');
		draft = saved;
		error = '';
		confirmDiscard = false;
		dialog.showModal();
	}

	function requestClose() {
		if (dirty) confirmDiscard = true;
		else dialog.close();
	}

	function saveNote() {
		const next = draft.trim();
		if (read<string>(key, '') !== saved) {
			error = 'Catatan berubah di tab lain. Salin draf ini sebelum membuka catatan lagi.';
			return;
		}
		if (!save(key, next)) {
			error = 'Catatan gagal disimpan. Draf masih bisa disalin.';
			return;
		}
		saved = next;
		draft = next;
		dialog.close();
	}
</script>

<button
	class="ml-btn note-button"
	class:mint={!!saved}
	type="button"
	aria-haspopup="dialog"
	onclick={openNote}
>
	<NotebookPen size={15} />Catatan
</button>

<dialog
	class="ml-dialog"
	bind:this={dialog}
	aria-label={'Catatan ' + code}
	oncancel={(event) => {
		event.preventDefault();
		requestClose();
	}}
>
	<header>
		<h2>Catatan {code}</h2>
		<button class="ml-icon" type="button" aria-label="Tutup catatan" onclick={requestClose}
			><X size={17} /></button
		>
	</header>
	<form
		onsubmit={(event) => {
			event.preventDefault();
			saveNote();
		}}
	>
		<label>
			Catatan riset
			<textarea
				class="ml-input"
				rows="7"
				maxlength="4000"
				bind:value={draft}
				placeholder="Tesis, level yang dipantau, atau hal yang perlu dicek lagi."
				oninput={() => {
					confirmDiscard = false;
					error = '';
				}}></textarea>
		</label>
		<p class="text-muted">Tersimpan di browser ini. Simpan kolom kosong untuk menghapus catatan.</p>
		{#if error}<p role="alert">{error}</p>{/if}
		{#if confirmDiscard}<p role="status">Buang perubahan yang belum disimpan?</p>{/if}
		<div class="actions">
			{#if confirmDiscard}
				<button class="ml-btn" type="button" onclick={() => dialog.close()}>Buang perubahan</button>
			{/if}
			<button class="ml-btn mint" type="submit" disabled={!dirty}>Simpan catatan</button>
		</div>
	</form>
</dialog>

<style>
	.note-button {
		gap: 6px;
	}
	form,
	label {
		display: grid;
		gap: 8px;
	}
	textarea {
		width: 100%;
		resize: vertical;
		max-height: 42dvh;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 8px;
	}
	@media (max-width: 570px) {
		.note-button,
		.actions button {
			min-height: 44px;
		}
	}
</style>
