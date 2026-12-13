// platformEnhancements.ts - Modular client orchestration for Favorites, Continue Playing,
// Command Palette (Ctrl+K), Custom Key Remapper, Live Gamepad Tester, IndexedDB Save Manager,
// ZIP Export/Import, Screenshot/Clip Capture, and PWA Install/Offline UI.

import JSZip from 'jszip';
import allGames, { type GameItem } from '../data/index';
import { searchCommandPalette } from '../utils/catalog';
import {
  buildBackupBundle,
  clearAllCachedNdsRoms,
  clearAllSaveSlots,
  clearRecentGames,
  deleteSaveSlot,
  formatKeyCodeLabel,
  formatRelativeTime,
  getFavoriteIds,
  getKeybindings,
  getRecentGames,
  listSaveSlots,
  putSaveSlot,
  recordRecentGame,
  resetKeybindings,
  saveKeybindings,
  STORAGE_KEYS,
  toggleFavoriteId,
  validateBackupBundle,
  type KeyBindingsConfig,
} from '../utils/storage';

type EmulatorManagerLike = {
  launchGame: (opts: {
    title: string;
    system: 'java' | 'nds';
    gameId?: string;
    fileOrUrl?: File | Blob | string;
    romUrl?: string;
    executable?: string;
    stateBytes?: Uint8Array;
  }) => Promise<void>;
  showToast: (msg: string) => void;
  refreshFavoritesFilter?: () => void;
  refreshNdsKeybindings?: () => void;
};

let activeRecorder: MediaRecorder | null = null;
let recordedChunks: Blob[] = [];
let gamepadRafId: number | null = null;
let listeningRemap: { system: 'java' | 'nds'; action: string; btn: HTMLButtonElement } | null = null;
let deferredInstallPrompt: any = null;
let cachedKeybindings: KeyBindingsConfig = getKeybindings();

export function getActiveKeybindings(): KeyBindingsConfig {
  return cachedKeybindings;
}

export function findActiveEmulatorCanvas(): HTMLCanvasElement | null {
  const candidates: (HTMLCanvasElement | null)[] = [];

  const ndsConsole = document.getElementById('nds-console-screen');
  if (ndsConsole && !ndsConsole.classList.contains('hidden')) {
    const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
    try {
      const ndsCanvas = ndsFrame?.contentDocument?.querySelector('canvas') as HTMLCanvasElement | null;
      if (ndsCanvas && ndsCanvas.width > 0 && ndsCanvas.height > 0) {
        candidates.push(ndsCanvas);
      }
    } catch {
      // ignore cross-origin
    }
  }

  const iframe = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
  try {
    const innerCanvas = iframe?.contentDocument?.querySelector('canvas') as HTMLCanvasElement | null;
    if (innerCanvas && innerCanvas.width > 0 && innerCanvas.height > 0) {
      candidates.push(innerCanvas);
    }
  } catch {
    // ignore cross-origin
  }

  const fallback = document.getElementById('j2me-canvas') as HTMLCanvasElement | null;
  if (fallback && !fallback.classList.contains('hidden')) {
    candidates.push(fallback);
  }

  return candidates.find((c) => c && c.width > 0 && c.height > 0) || null;
}

export function captureCanvasThumbnail(): string | undefined {
  const canvas = findActiveEmulatorCanvas();
  if (!canvas) return undefined;
  try {
    const thumb = document.createElement('canvas');
    thumb.width = 160;
    thumb.height = 100;
    const ctx = thumb.getContext('2d');
    if (!ctx) return undefined;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, thumb.width, thumb.height);
    ctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
    return thumb.toDataURL('image/png');
  } catch {
    return undefined;
  }
}

export function recordGamePlay(gameId: string | undefined, fallbackTitle: string, fallbackSystem: string) {
  const matched = gameId ? allGames.find((g) => g.id === gameId) : undefined;
  if (!matched) {
    // Still track custom ROMs if desired, or skip non-catalog items without ID
    if (!gameId) return;
    recordRecentGame({
      id: gameId,
      title: fallbackTitle,
      system: fallbackSystem,
      systemName: fallbackSystem.toUpperCase(),
      coverImage: '/images/covers/retro-default.svg',
    });
  } else {
    recordRecentGame({
      id: matched.id,
      title: matched.title,
      system: matched.system,
      systemName: matched.systemName,
      coverImage: matched.coverImage,
    });
  }
  renderContinuePlaying();
}

export async function recordSaveSlot(
  gameId: string,
  gameTitle: string,
  system: string,
  note = 'Quick Save Snapshot',
  payloadBase64?: string
) {
  try {
    const thumbnail = captureCanvasThumbnail();
    await putSaveSlot({
      slotId: `${gameId}_${Date.now()}`,
      gameId,
      gameTitle,
      system,
      savedAt: Date.now(),
      thumbnail,
      note,
      payloadBase64,
    });
    await renderSaveSlotsList();
  } catch (e) {
    console.warn('[DosPlayZone] Save slot record skipped:', e);
  }
}

// =========================================================================
// 1. FAVORITES UI SYNC
// =========================================================================
export function syncFavoritesUI() {
  const favIds = new Set(getFavoriteIds());

  document.querySelectorAll<HTMLElement>('.fav-toggle-btn').forEach((btn) => {
    const id = btn.getAttribute('data-fav-id');
    if (!id) return;
    const active = favIds.has(id);
    btn.classList.toggle('is-favorited', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    const label = btn.querySelector('.fav-label');
    if (label) label.textContent = active ? 'Favorited' : 'Favorite';
  });

  const sidebarCount = document.getElementById('sidebar-fav-count');
  if (sidebarCount) sidebarCount.textContent = String(favIds.size);

  const libFavCount = document.getElementById('library-fav-count');
  if (libFavCount) libFavCount.textContent = String(favIds.size);
}

// =========================================================================
// 2. CONTINUE PLAYING STRIP (HOMEPAGE)
// =========================================================================
export function renderContinuePlaying(manager?: EmulatorManagerLike) {
  const section = document.getElementById('continue-playing-section');
  const grid = document.getElementById('continue-playing-grid');
  if (!section || !grid) return;

  const recents = getRecentGames().slice(0, 4);
  if (recents.length === 0) {
    section.classList.add('hidden');
    grid.innerHTML = '';
    return;
  }

  section.classList.remove('hidden');
  grid.innerHTML = recents
    .map(
      (item) => `
      <div class="bg-[#212121] hover:bg-[#292929] border border-white/10 rounded-[10px] p-3 flex items-center gap-3 transition-all group">
        <a href="/game/${encodeURIComponent(item.id)}" class="w-16 h-16 rounded-[7px] overflow-hidden bg-[#141414] shrink-0 block">
          <img
            src="${item.coverImage}"
            alt="${item.title.replace(/"/g, '&quot;')}"
            class="w-full h-full object-cover group-hover:scale-105 transition-transform"
            onerror="this.onerror=null;this.src='/images/covers/retro-default.svg'"
          />
        </a>
        <div class="min-w-0 flex-1">
          <span class="text-[10px] font-semibold text-[#0075ff] uppercase tracking-wider block">${item.systemName}</span>
          <a href="/game/${encodeURIComponent(item.id)}" class="text-[13px] font-semibold text-[#ffffff] hover:text-[#0075ff] truncate block leading-snug">
            ${item.title}
          </a>
          <span class="text-[11px] text-[#737373] block mt-0.5">${formatRelativeTime(item.lastPlayedAt)} • ${item.playCount}x</span>
        </div>
        <button
          type="button"
          class="continue-play-btn shrink-0 px-3 py-1.5 rounded-[7px] bg-[#0075ff] hover:brightness-110 text-[#ffffff] text-[11px] font-semibold cursor-pointer"
          data-game-id="${item.id}"
        >
          Resume
        </button>
      </div>
    `
    )
    .join('');

  grid.querySelectorAll<HTMLButtonElement>('.continue-play-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-game-id');
      const found = allGames.find((g) => g.id === id);
      const mgr = manager || (window as any).emulatorManager;
      if (found && mgr) {
        mgr.launchGame({
          gameId: found.id,
          title: found.title,
          system: found.system,
          romUrl: found.romUrl,
          executable: found.executable,
        });
      }
    });
  });
}

// =========================================================================
// 3. GLOBAL COMMAND PALETTE (Ctrl+K / Slash)
// =========================================================================
function setupCommandPalette(manager: EmulatorManagerLike) {
  const modal = document.getElementById('command-palette-modal');
  const input = document.getElementById('cmd-palette-input') as HTMLInputElement | null;
  const resultsEl = document.getElementById('cmd-palette-results');
  const closeBtn = document.getElementById('cmd-palette-close');
  if (!modal || !input || !resultsEl) return;

  let currentResults: GameItem[] = [];
  let activeIdx = 0;

  const renderResults = (query: string) => {
    currentResults = searchCommandPalette(allGames, query, 12);
    activeIdx = 0;

    if (currentResults.length === 0) {
      resultsEl.innerHTML = `
        <div class="py-10 text-center text-[13px] text-[#737373]">
          No Java games matched "<span class="text-[#ffffff]">${query.replace(/</g, '&lt;')}</span>". Try searching by title, genre, tag (Gameloft, Nokia, Cricket), or year.
        </div>
      `;
      return;
    }

    resultsEl.innerHTML = currentResults
      .map(
        (g, idx) => `
        <div
          class="cmd-result-row flex items-center justify-between gap-3 px-3 py-2 rounded-[9px] cursor-pointer transition-colors ${
            idx === activeIdx ? 'bg-[#292929] border border-[#0075ff]/40' : 'hover:bg-[#252525] border border-transparent'
          }"
          data-idx="${idx}"
          data-game-id="${g.id}"
        >
          <div class="flex items-center gap-3 min-w-0">
            <img
              src="${g.coverImage}"
              alt="${g.title.replace(/"/g, '&quot;')}"
              class="w-10 h-10 rounded-[6px] object-cover bg-[#141414] shrink-0"
              onerror="this.onerror=null;this.src='/images/covers/retro-default.svg'"
            />
            <div class="min-w-0">
              <div class="text-[13px] font-semibold text-[#ffffff] truncate">${g.title}</div>
              <div class="text-[11px] text-[#999999] truncate">
                <span class="text-[#0075ff] font-medium">${g.systemName}</span> • ${g.year} • ${g.genre}
              </div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <a
              href="/game/${encodeURIComponent(g.id)}"
              class="cmd-details-link px-2.5 py-1 rounded-[6px] bg-[#1a1a1a] hover:bg-[#333333] text-[11px] text-[#cccccc] hover:text-[#ffffff] border border-white/10"
            >
              Details
            </a>
            <button
              type="button"
              class="cmd-play-btn px-2.5 py-1 rounded-[6px] bg-[#0075ff] hover:brightness-110 text-[11px] font-semibold text-[#ffffff] cursor-pointer"
              data-game-id="${g.id}"
            >
              Play
            </button>
          </div>
        </div>
      `
      )
      .join('');

    resultsEl.querySelectorAll<HTMLElement>('.cmd-result-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.cmd-details-link')) {
          closePalette();
          return;
        }
        const id = row.getAttribute('data-game-id');
        const game = allGames.find((item) => item.id === id);
        if (game) {
          closePalette();
          manager.launchGame({
            gameId: game.id,
            title: game.title,
            system: game.system,
            romUrl: game.romUrl,
            executable: game.executable,
          });
        }
      });
    });
  };

  const highlightActive = () => {
    resultsEl.querySelectorAll<HTMLElement>('.cmd-result-row').forEach((row, idx) => {
      if (idx === activeIdx) {
        row.classList.add('bg-[#292929]', 'border-[#0075ff]/40');
        row.classList.remove('border-transparent');
        row.scrollIntoView({ block: 'nearest' });
      } else {
        row.classList.remove('bg-[#292929]', 'border-[#0075ff]/40');
        row.classList.add('border-transparent');
      }
    });
  };

  const openPalette = () => {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    input.value = '';
    renderResults('');
    setTimeout(() => input.focus(), 20);
  };

  const closePalette = () => {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  };

  document.querySelectorAll('.open-cmd-palette-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openPalette();
    });
  });

  closeBtn?.addEventListener('click', closePalette);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closePalette();
  });

  input.addEventListener('input', () => renderResults(input.value));

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (currentResults.length > 0) {
        activeIdx = (activeIdx + 1) % currentResults.length;
        highlightActive();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (currentResults.length > 0) {
        activeIdx = (activeIdx - 1 + currentResults.length) % currentResults.length;
        highlightActive();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = currentResults[activeIdx];
      if (chosen) {
        closePalette();
        manager.launchGame({
          gameId: chosen.id,
          title: chosen.title,
          system: chosen.system,
          romUrl: chosen.romUrl,
          executable: chosen.executable,
        });
      }
    } else if (e.key === 'Escape') {
      closePalette();
    }
  });

  // Global Ctrl+K / Cmd+K / Slash shortcut
  document.addEventListener('keydown', (e) => {
    const playerModal = document.getElementById('player-modal');
    const isPlayerOpen = playerModal && !playerModal.classList.contains('opacity-0');
    if (isPlayerOpen) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (modal.classList.contains('hidden')) openPalette();
      else closePalette();
      return;
    }

    const tag = (e.target as HTMLElement | null)?.tagName || '';
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (!isTyping && e.key === '/') {
      e.preventDefault();
      openPalette();
    }
  });
}

function base64ToUint8Array(base64: string): Uint8Array {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

// =========================================================================
// 4. CUSTOM KEY REMAPPER & LIVE GAMEPAD TESTER
// =========================================================================
function setupKeyRemapperAndGamepadTester(manager: EmulatorManagerLike) {
  cachedKeybindings = getKeybindings();

  const renderBindingLabels = () => {
    document.querySelectorAll<HTMLButtonElement>('.remap-key-btn').forEach((btn) => {
      const sys = (btn.getAttribute('data-system') || 'java') as 'java' | 'nds';
      const action = btn.getAttribute('data-action') || '';
      const code = (cachedKeybindings[sys] as Record<string, string>)?.[action] || '';
      btn.textContent = formatKeyCodeLabel(code);
      btn.classList.remove('border-[#0075ff]', 'bg-[#0075ff]/25', 'text-[#60a5fa]');
    });
  };

  renderBindingLabels();

  document.querySelectorAll<HTMLButtonElement>('.remap-key-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      renderBindingLabels();
      const sys = (btn.getAttribute('data-system') || 'java') as 'java' | 'nds';
      const action = btn.getAttribute('data-action') || '';
      listeningRemap = { system: sys, action, btn };
      btn.textContent = 'Press key...';
      btn.classList.add('border-[#0075ff]', 'bg-[#0075ff]/25', 'text-[#60a5fa]');
    });
  });

  window.addEventListener('keydown', (e) => {
    if (!listeningRemap) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.code === 'Escape') {
      listeningRemap = null;
      renderBindingLabels();
      return;
    }
    const { system, action } = listeningRemap;
    (cachedKeybindings[system] as Record<string, string>)[action] = e.code;
    cachedKeybindings = saveKeybindings(cachedKeybindings);
    listeningRemap = null;
    renderBindingLabels();
    if (system === 'nds') {
      manager.refreshNdsKeybindings?.();
    }
    manager.showToast(`Bound ${system.toUpperCase()} ${action.toUpperCase()} → ${formatKeyCodeLabel(e.code)}`);
  });

  document.getElementById('reset-keybindings-btn')?.addEventListener('click', () => {
    cachedKeybindings = resetKeybindings();
    listeningRemap = null;
    renderBindingLabels();
    manager.refreshNdsKeybindings?.();
    manager.showToast('Keyboard bindings restored to defaults');
  });

  // Live Gamepad Tester RAF Loop (runs only while Controls Modal is open)
  const dot = document.getElementById('gamepad-status-dot');
  const statusLabel = document.getElementById('gamepad-status-label');
  const body = document.getElementById('gamepad-tester-body');
  const controlsModal = document.getElementById('controls-modal');

  const pollGamepad = () => {
    const isOpen = controlsModal && !controlsModal.classList.contains('opacity-0');
    if (!isOpen) {
      gamepadRafId = null;
      return;
    }

    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
    const pad = pads[0];

    if (!pad) {
      if (dot) dot.className = 'w-2 h-2 rounded-full bg-[#737373]';
      if (statusLabel) statusLabel.textContent = 'No controller detected';
      if (body && !body.dataset.emptyRendered) {
        body.dataset.emptyRendered = '1';
        body.innerHTML =
          'Connect any Xbox, PlayStation, or USB/Bluetooth gamepad and press any button to test live input mapping.';
      }
    } else {
      if (dot) dot.className = 'w-2 h-2 rounded-full bg-[#22c55e] animate-pulse';
      if (statusLabel) statusLabel.textContent = pad.id.slice(0, 34);
      if (body) {
        delete body.dataset.emptyRendered;
        const pressedHtml = pad.buttons
          .slice(0, 16)
          .map(
            (b, i) => `
            <span class="px-1.5 py-0.5 rounded font-mono text-[10px] border ${
              b.pressed
                ? 'bg-[#0075ff] text-white border-[#60a5fa]'
                : 'bg-[#141414] text-[#737373] border-white/10'
            }">B${i}</span>
          `
          )
          .join('');
        const ax0 = (pad.axes[0] || 0).toFixed(2);
        const ax1 = (pad.axes[1] || 0).toFixed(2);
        body.innerHTML = `
          <div class="space-y-2">
            <div class="flex flex-wrap gap-1">${pressedHtml}</div>
            <div class="flex items-center gap-4 text-[10.5px] font-mono text-[#999999]">
              <span>Left Stick X: <strong class="text-white">${ax0}</strong></span>
              <span>Left Stick Y: <strong class="text-white">${ax1}</strong></span>
            </div>
          </div>
        `;
      }
    }

    gamepadRafId = requestAnimationFrame(pollGamepad);
  };

  // Observe Controls Modal opening to start RAF loop & refresh Save Slots
  if (controlsModal) {
    const observer = new MutationObserver(() => {
      const isOpen = !controlsModal.classList.contains('opacity-0');
      if (isOpen) {
        renderBindingLabels();
        renderSaveSlotsList();
        if (!gamepadRafId) gamepadRafId = requestAnimationFrame(pollGamepad);
      }
    });
    observer.observe(controlsModal, { attributes: true, attributeFilter: ['class'] });
  }
}

// =========================================================================
// 5. SAVE STATE MANAGER + REAL ZIP EXPORT / IMPORT + SAFE CLEAR CACHE
// =========================================================================
export async function renderSaveSlotsList(manager?: EmulatorManagerLike) {
  const listEl = document.getElementById('save-slots-list');
  const countEl = document.getElementById('save-slots-count');
  if (!listEl) return;

  const slots = await listSaveSlots();
  if (countEl) countEl.textContent = `${slots.length} ${slots.length === 1 ? 'slot' : 'slots'}`;

  if (slots.length === 0) {
    listEl.innerHTML = `
      <div class="p-4 rounded-[8px] bg-[#212121] border border-white/5 text-center text-[12px] text-[#737373]">
        No save states captured yet. Launch a game and click Save (F6) to create your first slot.
      </div>
    `;
    return;
  }

  listEl.innerHTML = slots
    .map(
      (slot) => `
      <div class="flex items-center justify-between gap-3 p-2.5 rounded-[8px] bg-[#212121] border border-white/10">
        <div class="flex items-center gap-2.5 min-w-0">
          ${
            slot.thumbnail
              ? `<img src="${slot.thumbnail}" alt="Save thumbnail" class="w-14 h-10 rounded-[5px] object-cover border border-white/10 shrink-0 bg-black" />`
              : `<div class="w-14 h-10 rounded-[5px] bg-[#141414] border border-white/10 flex items-center justify-center text-[10px] font-mono text-[#0075ff] shrink-0">${slot.system.toUpperCase()}</div>`
          }
          <div class="min-w-0">
            <div class="text-[12.5px] font-semibold text-[#ffffff] truncate">${slot.gameTitle}</div>
            <div class="text-[10.5px] text-[#999999]">${slot.system.toUpperCase()} • ${formatRelativeTime(slot.savedAt)}</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            class="save-slot-launch-btn px-2.5 py-1 rounded-[6px] bg-[#0075ff] hover:brightness-110 text-[11px] font-medium text-white cursor-pointer"
            data-game-id="${slot.gameId}"
            data-slot-id="${slot.slotId}"
          >
            Play
          </button>
          <button
            type="button"
            class="save-slot-del-btn px-2 py-1 rounded-[6px] bg-[#292929] hover:bg-red-950/60 text-[11px] text-[#999999] hover:text-red-300 border border-white/10 cursor-pointer"
            data-slot-id="${slot.slotId}"
            title="Delete save slot"
          >
            ✕
          </button>
        </div>
      </div>
    `
    )
    .join('');

  listEl.querySelectorAll<HTMLButtonElement>('.save-slot-launch-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-game-id');
      const slotId = btn.getAttribute('data-slot-id');
      const matchedSlot = slots.find((s) => s.slotId === slotId);
      const found = allGames.find((g) => g.id === id);
      const mgr = manager || (window as any).emulatorManager;
      document.getElementById('controls-modal')?.classList.add('opacity-0', 'pointer-events-none');
      if (found && mgr) {
        mgr.launchGame({
          gameId: found.id,
          title: found.title,
          system: found.system,
          romUrl: found.romUrl,
          executable: found.executable,
          stateBytes: matchedSlot?.payloadBase64 ? base64ToUint8Array(matchedSlot.payloadBase64) : undefined,
        });
      }
    });
  });

  listEl.querySelectorAll<HTMLButtonElement>('.save-slot-del-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const slotId = btn.getAttribute('data-slot-id');
      if (!slotId) return;
      await deleteSaveSlot(slotId);
      await renderSaveSlotsList(manager);
    });
  });
}

function setupSaveExportImportAndClear(manager: EmulatorManagerLike) {
  const exportBtn = document.getElementById('export-all-saves-btn');
  const importBtn = document.getElementById('import-all-saves-btn');
  const importInput = document.getElementById('import-saves-input') as HTMLInputElement | null;
  const clearBtn = document.getElementById('clear-cache-btn');

  exportBtn?.addEventListener('click', async () => {
    try {
      const slots = await listSaveSlots();
      const bundle = buildBackupBundle(slots);
      const zip = new JSZip();
      zip.file('backup.json', JSON.stringify(bundle, null, 2));
      slots.forEach((slot, idx) => {
        if (slot.thumbnail && slot.thumbnail.startsWith('data:image/png;base64,')) {
          zip.file(
            `thumbnails/${idx + 1}_${slot.gameId}.png`,
            slot.thumbnail.split(',')[1],
            { base64: true }
          );
        }
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `dosplayzone-saves-${dateStr}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      manager.showToast(`Exported ${slots.length} save slots & settings (.zip)`);
    } catch (e) {
      console.error('[DosPlayZone] Export failed:', e);
      manager.showToast('Export failed — please try again');
    }
  });

  importBtn?.addEventListener('click', () => importInput?.click());
  importInput?.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      let jsonText = '';
      if (file.name.toLowerCase().endsWith('.zip')) {
        const zip = await JSZip.loadAsync(file);
        const backupFile = zip.file('backup.json');
        if (!backupFile) throw new Error('Missing backup.json in zip');
        jsonText = await backupFile.async('string');
      } else {
        jsonText = await file.text();
      }
      const parsed = validateBackupBundle(JSON.parse(jsonText));
      if (!parsed) throw new Error('Invalid backup archive format');

      localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(parsed.favorites));
      localStorage.setItem(STORAGE_KEYS.recents, JSON.stringify(parsed.recents));
      cachedKeybindings = saveKeybindings(parsed.keybindings);
      if (parsed.preferences.crtMode) {
        localStorage.setItem(STORAGE_KEYS.crtMode, parsed.preferences.crtMode);
      }
      for (const slot of parsed.saveSlots) {
        await putSaveSlot(slot);
      }
      syncFavoritesUI();
      renderContinuePlaying(manager);
      await renderSaveSlotsList(manager);
      manager.showToast(`Restored ${parsed.favorites.length} favorites & ${parsed.saveSlots.length} save slots!`);
    } catch (err) {
      console.error('[DosPlayZone] Import failed:', err);
      manager.showToast('Invalid save archive (.zip / .json)');
    } finally {
      importInput.value = '';
    }
  });

  // Two-step inline clear confirmation (zero window.confirm!)
  let disarmTimer: number | null = null;
  clearBtn?.addEventListener('click', async () => {
    const armed = clearBtn.getAttribute('data-confirm-armed') === 'true';
    if (!armed) {
      clearBtn.setAttribute('data-confirm-armed', 'true');
      clearBtn.textContent = 'Click again to wipe all';
      clearBtn.classList.add('bg-red-900/60', 'text-red-200', 'border-red-500/60');
      if (disarmTimer) window.clearTimeout(disarmTimer);
      disarmTimer = window.setTimeout(() => {
        clearBtn.setAttribute('data-confirm-armed', 'false');
        clearBtn.textContent = 'Clear All Data';
        clearBtn.classList.remove('bg-red-900/60', 'text-red-200', 'border-red-500/60');
      }, 4000);
      return;
    }

    if (disarmTimer) window.clearTimeout(disarmTimer);
    clearBtn.setAttribute('data-confirm-armed', 'false');
    clearBtn.textContent = 'Clear All Data';
    clearBtn.classList.remove('bg-red-900/60', 'text-red-200', 'border-red-500/60');

    localStorage.clear();
    await clearAllSaveSlots();
    await clearAllCachedNdsRoms();
    cachedKeybindings = getKeybindings();
    syncFavoritesUI();
    renderContinuePlaying(manager);
    await renderSaveSlotsList(manager);
    manager.refreshFavoritesFilter?.();
    manager.showToast('All browser saves, favorites & cache cleared');
  });
}

// =========================================================================
// 6. IN-GAME SCREENSHOT (.PNG) & GAMEPLAY CLIP RECORDER (.WEBM)
// =========================================================================
function setupMediaCapture(manager: EmulatorManagerLike) {
  const snapBtn = document.getElementById('capture-screenshot-btn');
  const recBtn = document.getElementById('record-clip-btn');
  const recLabel = document.getElementById('record-clip-label');
  const recDot = document.getElementById('record-clip-dot');

  const safeSlug = () => {
    const title = document.getElementById('player-game-title')?.textContent || 'retro-game';
    return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'retro-game';
  };

  snapBtn?.addEventListener('click', () => {
    const canvas = findActiveEmulatorCanvas();
    if (!canvas) {
      manager.showToast('Wait for game screen to render before capturing');
      return;
    }
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `dosplayzone-${safeSlug()}-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      manager.showToast('Screenshot saved (.png)');
    } catch {
      manager.showToast('Screenshot unavailable for this cross-origin frame');
    }
  });

  const stopRecording = () => {
    if (activeRecorder && activeRecorder.state !== 'inactive') {
      activeRecorder.stop();
    }
    recBtn?.classList.remove('hud-btn-recording');
    recDot?.classList.remove('animate-ping');
    if (recLabel) recLabel.textContent = 'Rec';
  };

  recBtn?.addEventListener('click', () => {
    if (activeRecorder && activeRecorder.state === 'recording') {
      stopRecording();
      return;
    }

    const canvas = findActiveEmulatorCanvas();
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      manager.showToast('Clip recording unavailable for this core or browser');
      return;
    }

    try {
      const stream = canvas.captureStream(30);
      recordedChunks = [];
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      activeRecorder = new MediaRecorder(stream, { mimeType });
      activeRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
      };
      activeRecorder.onstop = () => {
        const blob = new Blob(recordedChunks, { type: 'video/webm' });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `dosplayzone-${safeSlug()}-${Date.now()}.webm`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          manager.showToast('Gameplay clip saved (.webm)');
        }
        activeRecorder = null;
      };
      activeRecorder.start();
      recBtn.classList.add('hud-btn-recording');
      recDot?.classList.add('animate-ping');
      if (recLabel) recLabel.textContent = 'Stop';
      manager.showToast('Recording gameplay clip...');
    } catch {
      manager.showToast('Could not start clip recorder');
    }
  });

  // Stop recording cleanly if user exits player
  document.getElementById('exit-player-btn')?.addEventListener('click', stopRecording);
}

// =========================================================================
// 7. PWA INSTALL PROMPT & OFFLINE STATUS BANNER
// =========================================================================
function setupPwaAndOffline(manager: EmulatorManagerLike) {
  const installWrapper = document.getElementById('pwa-install-wrapper');
  const installBtn = document.getElementById('pwa-install-btn');
  const iosModal = document.getElementById('ios-install-modal');
  const closeIosBtn = document.getElementById('close-ios-install-btn');
  const offlineBanner = document.getElementById('offline-status-banner');

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as any).standalone);
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

  if (!isStandalone && isIos && installWrapper) {
    installWrapper.classList.remove('hidden');
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (!isStandalone && installWrapper) {
      installWrapper.classList.remove('hidden');
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    installWrapper?.classList.add('hidden');
    manager.showToast('DOSPLAYZONE installed for offline play!');
  });

  installBtn?.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        installWrapper?.classList.add('hidden');
      }
      deferredInstallPrompt = null;
    } else if (isIos && iosModal) {
      iosModal.classList.remove('hidden');
      iosModal.classList.add('flex');
    }
  });

  closeIosBtn?.addEventListener('click', () => {
    iosModal?.classList.add('hidden');
    iosModal?.classList.remove('flex');
  });
  iosModal?.addEventListener('click', (e) => {
    if (e.target === iosModal) {
      iosModal.classList.add('hidden');
      iosModal.classList.remove('flex');
    }
  });

  const updateOnlineBanner = () => {
    if (!offlineBanner) return;
    if (navigator.onLine) {
      offlineBanner.classList.add('hidden');
      offlineBanner.classList.remove('flex');
    } else {
      offlineBanner.classList.remove('hidden');
      offlineBanner.classList.add('flex');
    }
  };
  updateOnlineBanner();
  window.addEventListener('online', updateOnlineBanner);
  window.addEventListener('offline', updateOnlineBanner);
}

// =========================================================================
// MAIN INITIALIZER
// =========================================================================
export function initPlatformEnhancements(manager: EmulatorManagerLike) {
  // Favorites toggle click delegation
  document.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('.fav-toggle-btn');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const id = btn.getAttribute('data-fav-id');
    if (!id) return;
    const { isFavorite } = toggleFavoriteId(id);
    syncFavoritesUI();
    manager.refreshFavoritesFilter?.();
    manager.showToast(isFavorite ? 'Added to Favorites' : 'Removed from Favorites');
  });

  // Clear Continue Playing history
  document.getElementById('clear-recents-btn')?.addEventListener('click', () => {
    clearRecentGames();
    renderContinuePlaying(manager);
    manager.showToast('Recently played history cleared');
  });

  // Cross-page Enter search redirect (Sidebar & TopNav search on non-library pages)
  for (const inputId of ['global-search-input', 'header-search-input']) {
    const inp = document.getElementById(inputId) as HTMLInputElement | null;
    inp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !window.location.pathname.includes('/library')) {
        const q = inp.value.trim();
        if (q) {
          window.location.href = `/library?q=${encodeURIComponent(q)}`;
        }
      }
    });
  }

  syncFavoritesUI();
  renderContinuePlaying(manager);
  setupCommandPalette(manager);
  setupKeyRemapperAndGamepadTester(manager);
  setupSaveExportImportAndClear(manager);
  setupMediaCapture(manager);
  setupPwaAndOffline(manager);
}
