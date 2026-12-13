// emulatorManager.ts - Client-side orchestration for Nintendo DS & Java (J2ME) Web Emulators
import JSZip from 'jszip';
import gamesCatalog, { type GameSystem } from '../data/index';
import {
  formatKeyCodeLabel,
  getCachedNdsRom,
  getFavoriteIds,
  listCachedNdsRomIds,
  listSaveSlots,
  putCachedNdsRom,
  STORAGE_KEYS,
} from '../utils/storage';
import {
  getActiveKeybindings,
  initPlatformEnhancements,
  recordGamePlay,
  recordSaveSlot,
} from './platformEnhancements';

export interface LaunchOptions {
  title: string;
  system: GameSystem;
  gameId?: string;
  fileOrUrl?: File | Blob | string;
  romUrl?: string;
  executable?: string;
  core?: 'desmume2015' | 'melonds';
  screenLayout?: string;
  stateBytes?: Uint8Array;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

const NDS_ACTION_TO_BTN: Record<string, number> = {
  b: 0,
  y: 1,
  select: 2,
  start: 3,
  up: 4,
  down: 5,
  left: 6,
  right: 7,
  a: 8,
  x: 9,
  l: 10,
  r: 11,
  mic: 14,
};

const NDS_DPAD_INDEX_TO_DIR: Record<number, 'up' | 'down' | 'left' | 'right'> = {
  4: 'up',
  5: 'down',
  6: 'left',
  7: 'right',
};

class EmulatorManager {
  private activeSystem: GameSystem | null = null;
  private currentRunner: { system: GameSystem; stop: () => Promise<void>; exit: () => Promise<void> } | null = null;
  private isMuted: boolean = false;
  private isCrtEnabled: boolean = false;
  private isSidebarCollapsed: boolean = false;
  private masterVolume: number = 1.0;
  private activeLaunchOptions: LaunchOptions | null = null;
  public currentSpeedMultiplier: number = 1.0;
  private ndsCore: 'desmume2015' | 'melonds' = 'desmume2015';
  private ndsPerfMode: 'auto' | 'smooth' | 'turbo' | 'quality' = 'auto';
  private ndsLayout: string = 'top/bottom';
  private ndsPortraitLayout: string = 'top/bottom';
  private ndsLandscapeLayout: string = 'left/right';
  private ndsCurrentMode: 'desktop' | 'mobile-portrait' | 'mobile-landscape' = 'desktop';
  private ndsDesktopPadHidden: boolean = false;
  private ndsActiveSources = new Map<number, Set<string>>();
  private ndsActiveVisuals = new Map<number, Set<string>>();
  private ndsGamepadVisualRaf: number | null = null;
  private ndsOrientationTimer: number | null = null;
  private ndsMessageListener: ((e: MessageEvent) => void) | null = null;
  private pendingNdsSaveResolve: ((bytes: Uint8Array | null) => void) | null = null;
  private lastNdsStateBytes: Uint8Array | null = null;

  // Unified Library Filter & Discovery State
  private libState = {
    system: 'all' as 'all' | GameSystem,
    genreCategory: 'all',
    era: 'all',
    tag: 'all',
    search: '',
    sort: 'featured',
    favoritesOnly: false,
    instantOnly: false,
    page: 1,
  };
  private readonly pageSize: number = 22;

  private initialized = false;

  constructor() {
    this.bindEvents();
  }

  private safeInitStep(name: string, fn: () => void) {
    try {
      fn();
    } catch (error) {
      console.error(`[DosPlayZone] Failed to initialize ${name}:`, error);
    }
  }

  private bindEvents() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const init = () => {
      if (this.initialized) return;
      this.initialized = true;

      this.safeInitStep('sidebar', () => this.setupSidebarResponsive());
      this.safeInitStep('header search', () => this.setupHeaderSearch());
      this.safeInitStep('gamepad', () => this.setupGamepadDetection());
      this.safeInitStep('hero dropzone', () => this.setupHeroDropzone());
      this.safeInitStep('upload handlers', () => this.setupUploadHandlers());
      this.safeInitStep('player controls', () => this.setupPlayerControls());
      this.safeInitStep('filter tabs', () => this.setupFilterTabs());
      this.safeInitStep('view switcher', () => this.setupViewSwitcher());
      this.safeInitStep('hero switchers', () => this.setupHeroSwitchers());
      this.safeInitStep('controls modal', () => this.setupControlsModal());
      this.safeInitStep('platform enhancements', () => initPlatformEnhancements(this));
    };

    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
      init();
    }
  }

  public refreshFavoritesFilter() {
    if (this.libState.favoritesOnly) {
      this.libState.page = 1;
      this.updateLibraryDisplay();
    }
  }

  // Toast Notification Trigger
  public showToast(message: string) {
    const toast = document.getElementById('retro-toast');
    const msgEl = document.getElementById('toast-message');
    if (!toast || !msgEl) return;

    msgEl.textContent = message;
    toast.classList.remove('translate-y-20', 'opacity-0', 'pointer-events-none');
    toast.classList.add('translate-y-0', 'opacity-100');

    setTimeout(() => {
      toast.classList.remove('translate-y-0', 'opacity-100');
      toast.classList.add('translate-y-20', 'opacity-0', 'pointer-events-none');
    }, 2800);
  }

  // Responsive Sidebar: Mobile Drawer & Desktop Collapse
  private setupSidebarResponsive() {
    const collapseBtn = document.getElementById('collapse-sidebar-btn');
    const footerCollapseBtn = document.getElementById('collapse-sidebar-footer-btn');
    const collapseChevron = document.getElementById('collapse-chevron-icon');
    const footerChevron = document.getElementById('footer-chevron-icon');
    const collapsedSearchBtn = document.getElementById('collapsed-search-btn');
    const globalSearchInput = document.getElementById('global-search-input') as HTMLInputElement | null;
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const closeMobileBtn = document.getElementById('close-mobile-sidebar-btn');
    const backdrop = document.getElementById('sidebar-backdrop');
    const sidebar = document.getElementById('app-sidebar');
    const appShell = document.getElementById('app-shell');
    const sidebarNavLinks = document.querySelectorAll('.sidebar-nav-link');

    try {
      const saved = localStorage.getItem('dosplayzone_sidebar_collapsed');
      if (saved === 'true' && window.innerWidth >= 768) {
        this.isSidebarCollapsed = true;
        sidebar?.classList.add('sidebar-collapsed');
        appShell?.classList.add('sidebar-collapsed');
        collapseChevron?.classList.add('rotate-180');
        footerChevron?.classList.add('rotate-180');
      }
    } catch {
      // ignore storage access issues
    }

    const openMobileDrawer = () => {
      sidebar?.classList.remove('-translate-x-full');
      sidebar?.classList.add('translate-x-0');
      backdrop?.classList.remove('hidden');
      document.body.classList.add('overflow-hidden');
    };

    const closeMobileDrawer = () => {
      sidebar?.classList.add('-translate-x-full');
      sidebar?.classList.remove('translate-x-0');
      backdrop?.classList.add('hidden');
      document.body.classList.remove('overflow-hidden');
    };

    mobileMenuBtn?.addEventListener('click', openMobileDrawer);
    closeMobileBtn?.addEventListener('click', closeMobileDrawer);
    backdrop?.addEventListener('click', closeMobileDrawer);

    sidebarNavLinks.forEach((link) => {
      link.addEventListener('click', () => {
        if (window.innerWidth < 768) {
          closeMobileDrawer();
        }
      });
    });

    const toggleDesktopCollapse = () => {
      this.isSidebarCollapsed = !this.isSidebarCollapsed;

      if (this.isSidebarCollapsed) {
        sidebar?.classList.add('sidebar-collapsed');
        appShell?.classList.add('sidebar-collapsed');
        collapseChevron?.classList.add('rotate-180');
        footerChevron?.classList.add('rotate-180');
        try {
          localStorage.setItem('dosplayzone_sidebar_collapsed', 'true');
        } catch {}
      } else {
        sidebar?.classList.remove('sidebar-collapsed');
        appShell?.classList.remove('sidebar-collapsed');
        collapseChevron?.classList.remove('rotate-180');
        footerChevron?.classList.remove('rotate-180');
        try {
          localStorage.setItem('dosplayzone_sidebar_collapsed', 'false');
        } catch {}
      }
    };

    collapseBtn?.addEventListener('click', toggleDesktopCollapse);
    footerCollapseBtn?.addEventListener('click', toggleDesktopCollapse);

    collapsedSearchBtn?.addEventListener('click', () => {
      if (this.isSidebarCollapsed) {
        toggleDesktopCollapse();
        setTimeout(() => globalSearchInput?.focus(), 250);
      }
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        if (window.innerWidth >= 768) {
          toggleDesktopCollapse();
        } else if (sidebar?.classList.contains('translate-x-0')) {
          closeMobileDrawer();
        } else {
          openMobileDrawer();
        }
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth >= 768) {
        closeMobileDrawer();
      }
    });
  }

  // Header Search Toggle & Live Filtering
  private setupHeaderSearch() {
    const toggleBtn = document.getElementById('toggle-search-btn');
    const searchBar = document.getElementById('header-search-bar');
    const closeBtn = document.getElementById('close-search-btn');
    const searchInput = document.getElementById('header-search-input') as HTMLInputElement | null;
    const sidebarSearchInput = document.getElementById('global-search-input') as HTMLInputElement | null;
    const librarySearchInput = document.getElementById('library-search-input') as HTMLInputElement | null;

    const closeSearch = () => {
      searchBar?.classList.add('hidden');
      searchBar?.classList.remove('flex');
      toggleBtn?.classList.remove('hidden');
      if (searchInput) searchInput.value = '';
      if (librarySearchInput) librarySearchInput.value = '';
      if (sidebarSearchInput) sidebarSearchInput.value = '';
      this.libState.search = '';
      this.libState.page = 1;
      this.updateLibraryDisplay();
    };

    closeBtn?.addEventListener('click', closeSearch);

    searchInput?.addEventListener('input', (e) => {
      this.libState.search = (e.target as HTMLInputElement).value;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    sidebarSearchInput?.addEventListener('input', (e) => {
      this.libState.search = (e.target as HTMLInputElement).value;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    librarySearchInput?.addEventListener('input', (e) => {
      this.libState.search = (e.target as HTMLInputElement).value;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSearch();
      }
    });
  }

  // Gamepad API Detection
  private setupGamepadDetection() {
    const badge = document.getElementById('gamepad-badge');
    const badgeText = document.getElementById('gamepad-text');

    const updateGamepadStatus = () => {
      const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
      let connectedGamepad = null;
      for (const gp of gamepads) {
        if (gp) {
          connectedGamepad = gp;
          break;
        }
      }

      if (connectedGamepad) {
        const name = connectedGamepad.id.split('(')[0].trim() || 'Gamepad';
        if (badgeText) badgeText.textContent = `🎮 ${name}`;
        badge?.classList.remove('hidden');
        this.showToast(`Gamepad Connected: ${name}`);
        this.startNdsGamepadVisualLoop();
      } else if (badgeText) {
        badgeText.textContent = 'Keyboard Ready';
      }
    };

    window.addEventListener('gamepadconnected', updateGamepadStatus);
    window.addEventListener('gamepaddisconnected', () => {
      if (badgeText) badgeText.textContent = 'Keyboard Ready';
      this.showToast('Gamepad Disconnected');
      this.stopNdsGamepadVisualLoop();
    });
  }

  // Hero JAR Dropzone
  private setupHeroDropzone() {
    const heroDropzone = document.getElementById('hero-dropzone');
    const heroInput = document.getElementById('hero-rom-input') as HTMLInputElement | null;

    heroDropzone?.addEventListener('click', () => heroInput?.click());

    heroDropzone?.addEventListener('dragover', (e) => {
      e.preventDefault();
      heroDropzone.classList.add('border-[#0075ff]', 'bg-[#292929]');
    });

    heroDropzone?.addEventListener('dragleave', () => {
      heroDropzone.classList.remove('border-[#0075ff]', 'bg-[#292929]');
    });

    heroDropzone?.addEventListener('drop', (e) => {
      e.preventDefault();
      heroDropzone.classList.remove('border-[#0075ff]', 'bg-[#292929]');
      if (e.dataTransfer && e.dataTransfer.files.length > 0) {
        this.processUserFile(e.dataTransfer.files[0]);
      }
    });

    heroInput?.addEventListener('change', () => {
      if (heroInput.files && heroInput.files.length > 0) {
        this.processUserFile(heroInput.files[0]);
      }
    });
  }

  private async detectFileSystem(file: File): Promise<'nds' | 'java' | null> {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'nds' || ext === '7z') return 'nds';
    if (ext === 'jar' || ext === 'jad') return 'java';
    if (ext === 'zip') {
      try {
        const zip = await JSZip.loadAsync(await file.arrayBuffer());
        const entries = Object.keys(zip.files).filter((k) => !zip.files[k].dir && !k.includes('__MACOSX'));
        if (entries.some((k) => k.toLowerCase().endsWith('.nds'))) return 'nds';
        if (entries.some((k) => /\.(jar|jad)$/i.test(k))) return 'java';
      } catch {
        // fallback to nds for generic .zip ROMs
      }
      return 'nds';
    }
    return null;
  }

  private async processUserFile(file: File) {
    const detected = await this.detectFileSystem(file);
    if (!detected) {
      this.showToast('Supported formats: Nintendo DS (.nds, .zip, .7z) or Java (.jar, .jad)');
      return;
    }

    const label = detected === 'nds' ? 'Nintendo DS' : 'Java (J2ME)';
    this.showToast(`Loaded ${file.name} for ${label}`);
    await this.launchGame({
      title: file.name.replace(/\.(nds|zip|7z|jar|jad)$/i, ''),
      system: detected,
      fileOrUrl: file,
    });
  }

  // Unified Dual-Console Game Launcher (Nintendo DS + Java J2ME)
  public async launchGame(options: LaunchOptions) {
    const catalogMatch = options.gameId ? gamesCatalog.find((g) => g.id === options.gameId) : undefined;
    const resolvedSystem: GameSystem = options.system || catalogMatch?.system || 'java';
    const mergedOptions: LaunchOptions = {
      ...options,
      title: options.title || catalogMatch?.title || (resolvedSystem === 'nds' ? 'Nintendo DS Game' : 'Java Game'),
      system: resolvedSystem,
      romUrl: options.romUrl ?? catalogMatch?.romUrl,
      executable: options.executable ?? catalogMatch?.executable,
      core: options.core ?? catalogMatch?.core,
      screenLayout: options.screenLayout ?? catalogMatch?.screenLayout,
    };
    this.activeLaunchOptions = { ...mergedOptions };

    recordGamePlay(mergedOptions.gameId, mergedOptions.title, resolvedSystem);

    const playerModal = document.getElementById('player-modal');
    const titleEl = document.getElementById('player-game-title');
    const badgeEl = document.getElementById('player-system-badge');
    const loader = document.getElementById('emulator-loader');
    const loaderStatus = document.getElementById('loader-status');
    const loaderSubstatus = document.getElementById('loader-substatus');
    const nokiaScreen = document.getElementById('nokia-mobile-screen');
    const ndsScreen = document.getElementById('nds-console-screen');

    if (!playerModal) return;

    document.documentElement.classList.add('overflow-hidden');
    document.body.classList.add('overflow-hidden');
    playerModal.classList.remove('opacity-0', 'pointer-events-none');
    if (titleEl) titleEl.textContent = mergedOptions.title;
    if (badgeEl) badgeEl.textContent = resolvedSystem === 'nds' ? 'NINTENDO DS' : 'JAVA J2ME';

    if (resolvedSystem === 'nds') {
      nokiaScreen?.classList.add('hidden');
      ndsScreen?.classList.remove('hidden');
      if (loaderStatus) loaderStatus.textContent = 'Booting Nintendo DS Core...';
      if (loaderSubstatus) loaderSubstatus.textContent = 'Initializing Dual-Screen 256×384 WebAssembly runtime';
    } else {
      ndsScreen?.classList.add('hidden');
      nokiaScreen?.classList.remove('hidden');
      playerModal.classList.remove('nds-mobile-active');
      if (loaderStatus) loaderStatus.textContent = 'Booting Java (J2ME) Virtual Machine...';
      if (loaderSubstatus) loaderSubstatus.textContent = 'Initializing Nokia 240×320 MIDP 2.0 runtime';
    }

    if (loader) loader.classList.remove('hidden');

    this.activeSystem = resolvedSystem;

    await this.stopActiveRunner();

    try {
      if (resolvedSystem === 'nds') {
        await this.startNdsGame(mergedOptions);
      } else {
        await this.startJavaGame(mergedOptions);
        this.showToast(`Active: ${mergedOptions.title}`);
        setTimeout(() => {
          loader?.classList.add('hidden');
        }, 650);
      }
    } catch (err) {
      console.error(`[DosPlayZone] ${resolvedSystem} launch error:`, err);
      this.showToast(`Could not start ${resolvedSystem === 'nds' ? 'Nintendo DS' : 'Java J2ME'} core`);
      loader?.classList.add('hidden');
    }
  }

  private readonly J2ME_KEYMAP: Record<string, number> = {
    up: -1,
    down: -2,
    left: -3,
    right: -4,
    fire: -5,
    enter: -5,
    soft1: -6,
    soft2: -7,
    lsk: -6,
    rsk: -7,
    '0': 48,
    '1': 49,
    '2': 50,
    '3': 51,
    '4': 52,
    '5': 53,
    '6': 54,
    '7': 55,
    '8': 56,
    '9': 57,
    '*': 42,
    '#': 35,
  };

  private sendJ2MEKey(key: string, isPress: boolean) {
    const code = this.J2ME_KEYMAP[key.toLowerCase()];
    if (code === undefined) return;

    const j2meFrame = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
    if (!j2meFrame || !j2meFrame.contentWindow) return;

    const win = j2meFrame.contentWindow as any;
    try {
      if (win.MIDP) {
        if (isPress && typeof win.MIDP.sendKeyPress === 'function') {
          win.MIDP.sendKeyPress(code);
        } else if (!isPress && typeof win.MIDP.sendKeyRelease === 'function') {
          win.MIDP.sendKeyRelease(code);
        }
      }
    } catch {}

    try {
      win.postMessage(
        {
          type: 'j2me-key',
          action: isPress ? 'down' : 'up',
          code,
        },
        '*'
      );
    } catch {}
  }

  private mapPcKeyToNokia(code: string, key: string): string | null {
    const customJava = getActiveKeybindings().java;
    if (customJava) {
      if (code === customJava.up) return 'up';
      if (code === customJava.down) return 'down';
      if (code === customJava.left) return 'left';
      if (code === customJava.right) return 'right';
      if (code === customJava.fire) return 'fire';
      if (code === customJava.lsk) return 'soft1';
      if (code === customJava.rsk) return 'soft2';
    }
    switch (code) {
      case 'ArrowUp':
      case 'KeyW':
      case 'Numpad8':
        return 'up';
      case 'ArrowDown':
      case 'KeyS':
      case 'Numpad2':
        return 'down';
      case 'ArrowLeft':
      case 'KeyA':
      case 'Numpad4':
        return 'left';
      case 'ArrowRight':
      case 'KeyD':
      case 'Numpad6':
        return 'right';
      case 'Enter':
      case 'Space':
      case 'Numpad5':
        return 'fire';
      case 'KeyQ':
        return 'soft1';
      case 'KeyE':
        return 'soft2';
      case 'Digit0':
      case 'Numpad0':
        return '0';
      case 'Digit1':
      case 'Numpad1':
        return '1';
      case 'Digit2':
        return '2';
      case 'Digit3':
      case 'Numpad3':
        return '3';
      case 'Digit4':
        return '4';
      case 'Digit5':
        return '5';
      case 'Digit6':
        return '6';
      case 'Digit7':
      case 'Numpad7':
        return '7';
      case 'Digit8':
        return '8';
      case 'Digit9':
      case 'Numpad9':
        return '9';
      case 'NumpadMultiply':
        return '*';
      case 'NumpadDivide':
      case 'Slash':
        return '#';
      default:
        if (['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '#'].includes(key)) {
          return key;
        }
        return null;
    }
  }

  private async startJavaGame(options: LaunchOptions) {
    const j2meFrame = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
    const loader = document.getElementById('emulator-loader');
    const loaderStatus = document.getElementById('loader-status');
    const loaderSubstatus = document.getElementById('loader-substatus');
    const progressBox = document.getElementById('loader-progress-box');
    const progressBar = document.getElementById('loader-progress-bar');
    const progressPct = document.getElementById('loader-progress-pct');
    const progressBytes = document.getElementById('loader-progress-bytes');
    const progressDetail = document.getElementById('loader-progress-detail');
    const playerFps = document.getElementById('player-fps');
    const playerRes = document.getElementById('player-res');

    if (playerFps) playerFps.textContent = '30 FPS (Authentic)';
    if (playerRes) playerRes.textContent = '240x320 (Nokia MIDP 2.0)';

    this.currentSpeedMultiplier = 1.0;
    (window as any).__emulatorSpeed = 1.0;
    (window as any).__j2meTargetFps = 30;
    this.updateSpeedUI();

    if (loader) loader.classList.remove('hidden');
    if (loaderStatus) loaderStatus.textContent = 'Booting J2ME CLDC 1.1 Core...';
    if (loaderSubstatus) loaderSubstatus.textContent = `Allocating Virtual Machine for ${options.title}`;
    if (progressBox) progressBox.classList.remove('hidden');
    if (progressBar) progressBar.style.width = '15%';
    if (progressPct) progressPct.textContent = '15%';
    if (progressDetail) progressDetail.textContent = 'Connecting to archive...';
    if (progressBytes) progressBytes.textContent = 'Connecting...';

    // 1. Resolve JAR URL
    let jarUrl = options.romUrl || '';
    let launchJarUrl = '';
    let createdBlobUrl: string | null = null;

    if (options.fileOrUrl instanceof File || options.fileOrUrl instanceof Blob) {
      if (progressDetail) progressDetail.textContent = 'Loading uploaded JAR...';
      try {
        const buf = await (options.fileOrUrl as Blob).arrayBuffer();
        (window as any).__uploadedJarData = buf;
        (window as any).__uploadedJarName = (options.fileOrUrl as File).name || 'uploaded.jar';
      } catch (e) {
        console.warn('[DosPlayZone] Could not cache uploaded jar buffer:', e);
      }
      jarUrl = URL.createObjectURL(options.fileOrUrl);
      createdBlobUrl = jarUrl;
      launchJarUrl = 'uploaded.jar';
    } else if (!jarUrl) {
      const gameEntry = gamesCatalog.find(
        (g) =>
          (options.gameId && g.id === options.gameId) ||
          g.title.toLowerCase() === options.title.toLowerCase() ||
          g.title.toLowerCase().includes(options.title.toLowerCase())
      );
      if (gameEntry && gameEntry.romUrl) {
        jarUrl = gameEntry.romUrl;
      }
    }

    if (!jarUrl) {
      jarUrl = '/games/java/BounceTales-240.jar';
    }

    if (!launchJarUrl) {
      launchJarUrl = jarUrl;
    }

    if (jarUrl.startsWith('http://') || jarUrl.startsWith('https://')) {
      try {
        if (progressDetail) progressDetail.textContent = `Streaming ${options.title}...`;
        if (progressBytes) progressBytes.textContent = 'Downloading from Cloud CDN...';

        const response = await fetch(jarUrl);
        if (response.ok) {
          const totalBytes = Number(response.headers.get('content-length')) || 0;
          let loadedBytes = 0;

          if (response.body && totalBytes > 0) {
            const reader = response.body.getReader();
            const chunks: Uint8Array[] = [];

            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) {
                chunks.push(value);
                loadedBytes += value.length;
                const pct = Math.min(99, Math.round((loadedBytes / totalBytes) * 100));
                if (progressBar) progressBar.style.width = `${pct}%`;
                if (progressPct) progressPct.textContent = `${pct}%`;
                if (progressBytes) {
                  progressBytes.textContent = `${(loadedBytes / 1024).toFixed(0)} KB / ${(totalBytes / 1024).toFixed(0)} KB`;
                }
              }
            }

            const merged = new Uint8Array(loadedBytes);
            let offset = 0;
            for (const chunk of chunks) {
              merged.set(chunk, offset);
              offset += chunk.length;
            }
            const blob = new Blob([merged.buffer], { type: 'application/java-archive' });
            createdBlobUrl = URL.createObjectURL(blob);
            launchJarUrl = createdBlobUrl;
          } else {
            const arrayBuf = await response.arrayBuffer();
            const blob = new Blob([arrayBuf], { type: 'application/java-archive' });
            createdBlobUrl = URL.createObjectURL(blob);
            launchJarUrl = createdBlobUrl;
          }
        }
      } catch (fetchErr) {
        console.warn('[DosPlayZone] Direct prefetch failed, using direct URL in iframe:', fetchErr);
        launchJarUrl = jarUrl;
      }
    }

    // 2. Set up current runner cleanup hooks
    const cleanup = async () => {
      if (j2meFrame) j2meFrame.src = 'about:blank';
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
        createdBlobUrl = null;
      }
      (window as any).__uploadedJarData = null;
      (window as any).__uploadedJarName = null;
    };

    this.currentRunner = {
      system: 'java',
      stop: cleanup,
      exit: cleanup,
    };

    // 3. Point j2me-frame to J2ME runner
    if (j2meFrame) {
      if (progressBar) progressBar.style.width = '100%';
      if (progressPct) progressPct.textContent = '100%';
      if (progressDetail) progressDetail.textContent = 'Booting Nokia Phone Screen...';

      let canvasSize = 'size-240x320';
      const checkStr = (jarUrl + ' ' + (options.title || '')).toLowerCase();
      if (checkStr.includes('320x240') || checkStr.includes('-320x240')) {
        canvasSize = 'size-320x240';
      } else if (checkStr.includes('176x220') || checkStr.includes('-220')) {
        canvasSize = 'size-176x220';
      } else if (checkStr.includes('176x208') || checkStr.includes('-176')) {
        canvasSize = 'size-176x208';
      } else if (checkStr.includes('128x160') || checkStr.includes('-96')) {
        canvasSize = 'size-128x160';
      } else if (checkStr.includes('-128') || checkStr.includes('128x128') || checkStr.includes('bounce-v1.9')) {
        canvasSize = 'size-128x128';
      }

      if (playerRes) {
        playerRes.textContent = `${canvasSize.replace('size-', '')} (Nokia J2ME)`;
      }

      const iframeSrc = `/emulators/j2me/main.html?jars=${encodeURIComponent(launchJarUrl)}&gamepad=0&gamepadSize=gamepad-0&canvasSize=${canvasSize}&_t=${Date.now()}`;
      j2meFrame.src = iframeSrc;

      j2meFrame.onload = () => {
        setTimeout(() => {
          loader?.classList.add('hidden');
          j2meFrame.focus?.();
        }, 500);
      };
    }

    // Fail-safe auto hide loader
    setTimeout(() => {
      loader?.classList.add('hidden');
    }, 4000);
  }

  private isNdsMobileDevice(): boolean {
    if (typeof window === 'undefined') return false;
    const hasCoarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const hasAnyFine = window.matchMedia?.('(any-pointer: fine)').matches ?? false;
    const hasTouch = hasCoarse || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const shortSide = Math.min(window.innerWidth, window.innerHeight);
    if (hasCoarse && !hasAnyFine) return true;
    if (hasTouch && shortSide <= 600) return true;
    return false;
  }

  private formatCompactKeycap(code: string): string {
    const compact: Record<string, string> = {
      ArrowUp: '↑',
      ArrowDown: '↓',
      ArrowLeft: '←',
      ArrowRight: '→',
      ShiftRight: 'R-Shf',
      ShiftLeft: 'L-Shf',
      ControlLeft: 'L-Ctl',
      ControlRight: 'R-Ctl',
      Space: 'Spc',
      Enter: 'Ent',
      Tab: 'Tab',
    };
    if (compact[code]) return compact[code];
    return formatKeyCodeLabel(code);
  }

  public refreshNdsKeybindings() {
    const ndsKeys = getActiveKeybindings().nds as Record<string, string>;
    document.querySelectorAll<HTMLElement>('[data-nds-keycap]').forEach((el) => {
      const action = el.getAttribute('data-nds-keycap') || '';
      const code = ndsKeys[action];
      if (code) {
        el.textContent = this.formatCompactKeycap(code);
      }
    });

    if (this.activeSystem === 'nds') {
      const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
      ndsFrame?.contentWindow?.postMessage(
        { type: 'nds-update-keybindings', keybindings: ndsKeys },
        window.location.origin
      );
    }
  }

  private setNdsVisualSource(buttonIndex: number, source: string, active: boolean) {
    let set = this.ndsActiveVisuals.get(buttonIndex);
    if (!set) {
      set = new Set<string>();
      this.ndsActiveVisuals.set(buttonIndex, set);
    }
    if (active) set.add(source);
    else set.delete(source);

    const isPressed = set.size > 0;
    document.querySelectorAll<HTMLElement>(`[data-nds-btn="${buttonIndex}"]`).forEach((el) => {
      el.classList.toggle('is-pressed', isPressed);
    });

    const dpadDir = NDS_DPAD_INDEX_TO_DIR[buttonIndex];
    if (dpadDir) {
      document.querySelectorAll(`.nds-m-dpad-tri[data-dpad-dir="${dpadDir}"]`).forEach((tri) => {
        tri.classList.toggle('is-active', isPressed);
      });
    }
  }

  private sendNdsButtonInput(buttonIndex: number, source: string, active: boolean) {
    let set = this.ndsActiveSources.get(buttonIndex);
    if (!set) {
      set = new Set<string>();
      this.ndsActiveSources.set(buttonIndex, set);
    }
    const wasPressed = set.size > 0;
    if (active) set.add(source);
    else set.delete(source);
    const isPressed = set.size > 0;

    if (wasPressed !== isPressed) {
      const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
      ndsFrame?.contentWindow?.postMessage(
        { type: 'nds-input', buttonIndex, pressed: isPressed },
        window.location.origin
      );
    }
    this.setNdsVisualSource(buttonIndex, source, active);
  }

  private clearAllNdsButtonStates() {
    const activeInputButtons = Array.from(this.ndsActiveSources.keys());
    this.ndsActiveSources.clear();
    this.ndsActiveVisuals.clear();
    const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
    for (const btnIdx of activeInputButtons) {
      ndsFrame?.contentWindow?.postMessage(
        { type: 'nds-input', buttonIndex: btnIdx, pressed: false },
        window.location.origin
      );
    }
    document.querySelectorAll('#nds-console-screen .is-pressed').forEach((el) => el.classList.remove('is-pressed'));
    document.querySelectorAll('#nds-console-screen .nds-m-dpad-tri.is-active').forEach((el) => el.classList.remove('is-active'));
  }

  private getNdsActionForCode(code: string): { action: string; btnIdx?: number; isSwap?: boolean } | null {
    const ndsKeys = getActiveKeybindings().nds as Record<string, string>;
    if (code === ndsKeys.swapScreen) return { action: 'swapScreen', isSwap: true };
    for (const [action, btnIdx] of Object.entries(NDS_ACTION_TO_BTN)) {
      if (ndsKeys[action] === code) {
        return { action, btnIdx };
      }
    }
    return null;
  }

  private startNdsGamepadVisualLoop() {
    if (this.ndsGamepadVisualRaf !== null) return;
    const poll = () => {
      if (this.activeSystem !== 'nds') {
        this.ndsGamepadVisualRaf = null;
        return;
      }
      const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
      const gp = pads[0];
      if (!gp) {
        this.ndsGamepadVisualRaf = null;
        return;
      }
      // Standard Gamepad API mapping to DS buttons (0:B/Cross, 1:A/Circle, 2:Y/Square, 3:X/Triangle, 4:L, 5:R, 8:Select, 9:Start, 12..15:D-pad)
      const gpToDs: Array<[number, number]> = [
        [0, 0],
        [1, 8],
        [2, 1],
        [3, 9],
        [4, 10],
        [5, 11],
        [8, 2],
        [9, 3],
        [12, 4],
        [13, 5],
        [14, 6],
        [15, 7],
      ];
      for (const [gpIdx, dsIdx] of gpToDs) {
        const b = gp.buttons[gpIdx];
        const pressed = Boolean(b && (b.pressed || b.value > 0.5));
        this.setNdsVisualSource(dsIdx, 'gamepad', pressed);
      }
      const axX = gp.axes[0] || 0;
      const axY = gp.axes[1] || 0;
      if (Math.abs(axX) > 0.45) {
        this.setNdsVisualSource(6, 'gamepad-axis', axX < -0.45);
        this.setNdsVisualSource(7, 'gamepad-axis', axX > 0.45);
      } else {
        this.setNdsVisualSource(6, 'gamepad-axis', false);
        this.setNdsVisualSource(7, 'gamepad-axis', false);
      }
      if (Math.abs(axY) > 0.45) {
        this.setNdsVisualSource(4, 'gamepad-axis', axY < -0.45);
        this.setNdsVisualSource(5, 'gamepad-axis', axY > 0.45);
      } else {
        this.setNdsVisualSource(4, 'gamepad-axis', false);
        this.setNdsVisualSource(5, 'gamepad-axis', false);
      }
      this.ndsGamepadVisualRaf = requestAnimationFrame(poll);
    };
    this.ndsGamepadVisualRaf = requestAnimationFrame(poll);
  }

  private stopNdsGamepadVisualLoop() {
    if (this.ndsGamepadVisualRaf !== null) {
      cancelAnimationFrame(this.ndsGamepadVisualRaf);
      this.ndsGamepadVisualRaf = null;
    }
    for (const idx of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
      this.setNdsVisualSource(idx, 'gamepad', false);
      this.setNdsVisualSource(idx, 'gamepad-axis', false);
    }
  }

  private syncNdsViewportLayout(sendToCore = true) {
    if (typeof window === 'undefined') return;
    const consoleScreen = document.getElementById('nds-console-screen');
    const playerModal = document.getElementById('player-modal');
    if (!consoleScreen) return;

    const isMobile = this.isNdsMobileDevice();
    const isLandscape = window.innerWidth > window.innerHeight;
    const prevMode = this.ndsCurrentMode;
    const nextMode: 'desktop' | 'mobile-portrait' | 'mobile-landscape' = isMobile
      ? isLandscape
        ? 'mobile-landscape'
        : 'mobile-portrait'
      : 'desktop';

    this.ndsCurrentMode = nextMode;
    consoleScreen.setAttribute('data-nds-mode', nextMode);
    consoleScreen.setAttribute('data-pc-pad-hidden', this.ndsDesktopPadHidden ? 'true' : 'false');
    if (playerModal) {
      playerModal.classList.toggle('nds-mobile-active', isMobile && this.activeSystem === 'nds');
    }
    const toast = document.getElementById('retro-toast');
    if (toast) {
      toast.classList.toggle('nds-mobile-toast', isMobile && this.activeSystem === 'nds');
    }

    if (this.activeSystem === 'nds' && isMobile && prevMode !== nextMode) {
      const targetLayout = nextMode === 'mobile-landscape' ? this.ndsLandscapeLayout : this.ndsPortraitLayout;
      if (targetLayout !== this.ndsLayout) {
        this.applyNdsLayoutUi(targetLayout, false);
        if (sendToCore) {
          const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
          ndsFrame?.contentWindow?.postMessage(
            { type: 'nds-set-layout', layout: targetLayout },
            window.location.origin
          );
        }
      }
    }
  }

  private applyNdsLayoutUi(layout: string, rememberForOrientation = true) {
    this.ndsLayout = layout;
    const consoleScreen = document.getElementById('nds-console-screen');
    const screenFrame = document.getElementById('nds-screen-frame');
    const isWide = layout === 'left/right' || layout === 'right/left' || layout === 'top only' || layout === 'bottom only';

    if (consoleScreen) {
      consoleScreen.setAttribute('data-nds-layout', layout);
      consoleScreen.setAttribute('data-nds-wide', isWide ? 'true' : 'false');
    }

    if (rememberForOrientation) {
      if (this.ndsCurrentMode === 'mobile-landscape') {
        this.ndsLandscapeLayout = layout;
      } else if (this.ndsCurrentMode === 'mobile-portrait') {
        this.ndsPortraitLayout = layout;
      }
    }

    if (screenFrame) {
      screenFrame.classList.remove('nds-layout-vertical', 'nds-layout-horizontal', 'nds-layout-single');
      if (layout === 'left/right' || layout === 'right/left') {
        screenFrame.classList.add('nds-layout-horizontal');
      } else if (layout === 'top only' || layout === 'bottom only') {
        screenFrame.classList.add('nds-layout-single');
      } else {
        screenFrame.classList.add('nds-layout-vertical');
      }
    }

    document.querySelectorAll('.nds-layout-btn').forEach((btn) => {
      const btnLayout = btn.getAttribute('data-nds-layout');
      const active =
        btnLayout === layout ||
        (layout === 'bottom/top' && btnLayout === 'top/bottom') ||
        (layout === 'right/left' && btnLayout === 'left/right');
      btn.classList.toggle('bg-[#0075ff]', active);
      btn.classList.toggle('text-[#ffffff]', active);
      btn.classList.toggle('bg-[#292929]', !active);
      btn.classList.toggle('text-[#999999]', !active);
    });

    const touchFocusBtn = document.getElementById('nds-m-touch-btn');
    if (touchFocusBtn) {
      touchFocusBtn.classList.toggle('is-active-toggle', layout === 'bottom only' || layout === 'top only');
    }
  }

  private showNdsRomOverlay(options: LaunchOptions) {
    const loader = document.getElementById('emulator-loader');
    const overlay = document.getElementById('nds-rom-overlay');
    const titleEl = document.getElementById('nds-rom-overlay-title');
    const descEl = document.getElementById('nds-rom-overlay-desc');
    const selectBtn = document.getElementById('nds-byo-select-btn');
    const fileInput = document.getElementById('nds-byo-file-input') as HTMLInputElement | null;
    const rememberChk = document.getElementById('nds-remember-rom-chk') as HTMLInputElement | null;
    const browseInstant = document.getElementById('nds-browse-instant-link');

    loader?.classList.add('hidden');
    if (!overlay) return;

    if (titleEl) titleEl.textContent = `Load ${options.title} (.NDS)`;
    if (descEl) {
      descEl.textContent =
        `Retail Nintendo DS titles like ${options.title} are copyrighted and cannot be bundled on our server. Pick your own .nds, .zip, or .7z backup file to play in browser — or launch a 1-click Instant-Play NDS game below:`;
    }
    overlay.classList.remove('hidden');

    overlay.querySelectorAll('.nds-quick-instant-btn').forEach((btn) => {
      (btn as HTMLElement).onclick = () => {
        const quickId = btn.getAttribute('data-quick-id');
        const matched = quickId ? gamesCatalog.find((g) => g.id === quickId) : undefined;
        if (!matched) return;
        overlay.classList.add('hidden');
        this.launchGame({
          gameId: matched.id,
          title: matched.title,
          system: matched.system,
          romUrl: matched.romUrl,
          core: matched.core,
          screenLayout: matched.screenLayout,
        });
      };
    });

    if (browseInstant) {
      browseInstant.onclick = () => {
        this.activeSystem = null;
        this.stopActiveRunner();
        document.documentElement.classList.remove('overflow-hidden');
        document.body.classList.remove('overflow-hidden');
        document.getElementById('retro-toast')?.classList.remove('nds-mobile-toast');
        document.getElementById('player-modal')?.classList.remove('nds-mobile-active');
        document.getElementById('player-modal')?.classList.add('opacity-0', 'pointer-events-none');
      };
    }

    if (selectBtn && fileInput) {
      selectBtn.onclick = () => fileInput.click();
      fileInput.value = '';
      fileInput.onchange = async () => {
        const picked = fileInput.files?.[0];
        if (!picked) return;
        overlay.classList.add('hidden');
        if (rememberChk?.checked && options.gameId) {
          try {
            await putCachedNdsRom({
              gameId: options.gameId,
              fileName: picked.name,
              sizeBytes: picked.size,
              cachedAt: Date.now(),
              blob: picked,
            });
            this.showToast(`Saved ${picked.name} in browser cache for 1-click play`);
          } catch (e) {
            console.warn('[DosPlayZone] Could not cache NDS ROM in IndexedDB:', e);
          }
        }
        await this.launchGame({
          ...options,
          fileOrUrl: picked,
        });
      };
    }
  }

  private async startNdsGame(options: LaunchOptions) {
    const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
    const overlay = document.getElementById('nds-rom-overlay');
    const loader = document.getElementById('emulator-loader');
    const loaderStatus = document.getElementById('loader-status');
    const loaderSubstatus = document.getElementById('loader-substatus');
    const progressBox = document.getElementById('loader-progress-box');
    const progressBar = document.getElementById('loader-progress-bar');
    const progressPct = document.getElementById('loader-progress-pct');
    const progressBytes = document.getElementById('loader-progress-bytes');
    const progressDetail = document.getElementById('loader-progress-detail');
    const playerFps = document.getElementById('player-fps');
    const playerRes = document.getElementById('player-res');
    const coreSelect = document.getElementById('nds-core-select') as HTMLSelectElement | null;
    const perfSelect = document.getElementById('nds-perf-select') as HTMLSelectElement | null;

    overlay?.classList.add('hidden');
    this.lastNdsStateBytes = options.stateBytes || null;
    this.clearAllNdsButtonStates();

    let savedCore: 'desmume2015' | 'melonds' = 'desmume2015';
    let savedLayout = 'top/bottom';
    let savedPerf: 'auto' | 'smooth' | 'turbo' | 'quality' = 'auto';
    try {
      const storedCore = localStorage.getItem(STORAGE_KEYS.ndsCore);
      if (storedCore === 'melonds' || storedCore === 'desmume2015') savedCore = storedCore;
      const storedLayout = localStorage.getItem(STORAGE_KEYS.ndsLayout);
      if (storedLayout) savedLayout = storedLayout;
      savedPerf = this.normalizeNdsPerfMode(localStorage.getItem(STORAGE_KEYS.ndsPerfMode));
    } catch {}
    this.ndsPerfMode = savedPerf;
    if (perfSelect) perfSelect.value = savedPerf;

    const isMobile = this.isNdsMobileDevice();
    const isLandscape = typeof window !== 'undefined' && window.innerWidth > window.innerHeight;
    this.ndsPortraitLayout = options.screenLayout || (savedLayout === 'left/right' || savedLayout === 'right/left' ? 'top/bottom' : savedLayout);
    this.ndsLandscapeLayout =
      options.screenLayout === 'top only' || options.screenLayout === 'bottom only'
        ? options.screenLayout
        : 'left/right';

    this.ndsCore = options.core || savedCore;
    const initialLayout = isMobile
      ? isLandscape
        ? this.ndsLandscapeLayout
        : this.ndsPortraitLayout
      : options.screenLayout || savedLayout;

    if (coreSelect) coreSelect.value = this.ndsCore;
    this.syncNdsViewportLayout(false);
    this.applyNdsLayoutUi(initialLayout, false);
    this.refreshNdsKeybindings();
    this.startNdsGamepadVisualLoop();

    if (playerFps) playerFps.textContent = '60 FPS';
    if (playerRes) playerRes.textContent = `256×384 (${this.ndsCore === 'melonds' ? 'melonDS' : 'DeSmuME 2015'})`;

    this.currentSpeedMultiplier = 1.0;
    this.updateSpeedUI();

    if (loader) loader.classList.remove('hidden');
    if (loaderStatus) loaderStatus.textContent = `Booting ${this.ndsCore === 'melonds' ? 'melonDS' : 'DeSmuME 2015'} Core...`;
    if (loaderSubstatus) loaderSubstatus.textContent = `Preparing Nintendo DS dual screens for ${options.title}`;
    if (progressBox) progressBox.classList.remove('hidden');
    if (progressBar) progressBar.style.width = '12%';
    if (progressPct) progressPct.textContent = '12%';
    if (progressDetail) progressDetail.textContent = 'Resolving NDS ROM...';
    if (progressBytes) progressBytes.textContent = 'Initializing...';

    const abortController = new AbortController();
    let activeCleanup = async () => {
      abortController.abort();
      if (this.ndsMessageListener) {
        window.removeEventListener('message', this.ndsMessageListener);
        this.ndsMessageListener = null;
      }
      if (this.pendingNdsSaveResolve) {
        this.pendingNdsSaveResolve(null);
        this.pendingNdsSaveResolve = null;
      }
      if (ndsFrame) ndsFrame.src = 'about:blank';
      overlay?.classList.add('hidden');
    };

    this.currentRunner = {
      system: 'nds',
      stop: async () => activeCleanup(),
      exit: async () => activeCleanup(),
    };

    // 1. Resolve ROM File / Blob (always ensure a proper .nds / .zip / .7z File name for RetroArch)
    let romData: File | null = null;
    const ensureFileWithExt = (blobOrFile: Blob | File, fallbackName: string): File => {
      if (blobOrFile instanceof File && /\.(nds|zip|7z|rar)$/i.test(blobOrFile.name)) {
        return blobOrFile;
      }
      const cleanStem = (fallbackName || 'game').replace(/[^a-zA-Z0-9._-]+/g, '_');
      const finalName = /\.(nds|zip|7z|rar)$/i.test(cleanStem) ? cleanStem : `${cleanStem}.nds`;
      return new File([blobOrFile], finalName, { type: 'application/octet-stream' });
    };

    const resolveRemoteNdsUrl = (rawUrl: string): string => {
      const archiveMatch = rawUrl.match(/^https?:\/\/archive\.org\/download\/([^/]+)\/(.+)$/i);
      if (archiveMatch) {
        return `https://cors.archive.org/cors/${archiveMatch[1]}/${archiveMatch[2]}`;
      }
      return rawUrl;
    };

    if (options.fileOrUrl instanceof File || options.fileOrUrl instanceof Blob) {
      romData = ensureFileWithExt(options.fileOrUrl, options.title);
    } else if (options.gameId) {
      const cached = await getCachedNdsRom(options.gameId);
      if (cached && cached.blob) {
        romData = ensureFileWithExt(cached.blob, cached.fileName || options.gameId);
        if (progressDetail) progressDetail.textContent = `Loaded cached ROM (${cached.fileName})`;
        if (progressBytes) {
          progressBytes.textContent = `${(cached.blob.size / (1024 * 1024)).toFixed(2)} MB (Browser Cache)`;
        }
      }
    }

    if (!romData && options.romUrl) {
      const fetchUrl = resolveRemoteNdsUrl(options.romUrl);
      const isRemoteUrl = /^https?:\/\//i.test(fetchUrl);
      try {
        if (progressDetail) progressDetail.textContent = `Downloading ${options.title} to browser...`;
        const response = await fetch(fetchUrl, { signal: abortController.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const rawTail = fetchUrl.split('/').pop()?.split('?')[0] || `${options.gameId || 'game'}.nds`;
        let urlFileName = rawTail;
        try {
          urlFileName = decodeURIComponent(rawTail);
        } catch {}

        const totalBytes = Number(response.headers.get('content-length')) || 0;
        let loadedBytes = 0;
        if (response.body) {
          const reader = response.body.getReader();
          const chunks: Uint8Array[] = [];
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              chunks.push(value);
              loadedBytes += value.length;
              const pct = totalBytes > 0
                ? Math.min(95, Math.round((loadedBytes / totalBytes) * 100))
                : Math.min(90, 15 + Math.round(loadedBytes / (1024 * 1024)));
              if (progressBar) progressBar.style.width = `${pct}%`;
              if (progressPct) progressPct.textContent = totalBytes > 0 ? `${pct}%` : `${(loadedBytes / (1024 * 1024)).toFixed(1)} MB`;
              if (progressBytes) {
                progressBytes.textContent = totalBytes > 0
                  ? `${(loadedBytes / (1024 * 1024)).toFixed(2)} MB / ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`
                  : `${(loadedBytes / (1024 * 1024)).toFixed(2)} MB downloaded`;
              }
            }
          }
          // Stream chunks directly into Blob to avoid duplicating 100+ MB buffers in JS heap
          romData = ensureFileWithExt(new Blob(chunks as BlobPart[]), urlFileName);
          chunks.length = 0;
        } else {
          const buf = await response.arrayBuffer();
          romData = ensureFileWithExt(new Blob([buf]), urlFileName);
        }

        if (abortController.signal.aborted || this.activeSystem !== 'nds') {
          return;
        }

        if (isRemoteUrl && options.gameId && romData) {
          if (progressBar) progressBar.style.width = '98%';
          if (progressPct) progressPct.textContent = '98%';
          if (progressDetail) progressDetail.textContent = 'Saving ROM to browser cache...';
          try {
            await putCachedNdsRom({
              gameId: options.gameId,
              fileName: romData.name,
              sizeBytes: romData.size,
              cachedAt: Date.now(),
              blob: romData,
            });
            document.querySelectorAll(`.game-card[data-game-id="${options.gameId}"] .card-status-text`).forEach((statusText) => {
              statusText.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-[#22c55e]"></span>Cached .NDS Ready';
              statusText.classList.remove('text-[#999999]', 'text-[#737373]');
              statusText.classList.add('text-[#22c55e]');
            });
          } catch (cacheErr) {
            console.warn('[DosPlayZone] Could not persist remote NDS ROM in IndexedDB:', cacheErr);
          }
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || abortController.signal.aborted) {
          return;
        }
        console.warn('[DosPlayZone] Could not download NDS ROM URL:', err);
        this.showToast('Could not fetch remote ROM — select a local .nds file');
        this.showNdsRomOverlay(options);
        return;
      }
    }

    if (abortController.signal.aborted || this.activeSystem !== 'nds') {
      return;
    }

    if (!romData) {
      this.showNdsRomOverlay(options);
      return;
    }

    // 2. Wire Iframe Boot & Message Bridge
    if (progressBar) progressBar.style.width = '100%';
    if (progressPct) progressPct.textContent = '100%';
    if (progressDetail) progressDetail.textContent = 'Compiling WebAssembly Core...';

    if (!ndsFrame) return;

    this.ndsMessageListener = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'nds-player-ready') {
        const currentRom = romData;
        const romSizeBytes = currentRom ? currentRom.size : 0;
        ndsFrame.contentWindow?.postMessage(
          {
            type: 'nds-boot',
            payload: {
              title: options.title,
              gameId: options.gameId || options.title,
              core: this.ndsCore,
              perfMode: this.ndsPerfMode,
              romSizeBytes,
              layout: this.ndsLayout,
              volume: this.isMuted ? 0 : this.masterVolume,
              romData: currentRom,
              keybindings: getActiveKeybindings().nds,
              stateBytes: options.stateBytes || null,
            },
          },
          window.location.origin
        );
        // Release parent reference so large >60MB ROM blobs aren't retained twice
        romData = null;
      } else if (msg.type === 'nds-ready') {
        loader?.classList.add('hidden');
      } else if (msg.type === 'nds-started') {
        loader?.classList.add('hidden');
        this.showToast(`Active: ${options.title} (${this.ndsCore === 'melonds' ? 'melonDS' : 'DeSmuME 2015'})`);
        ndsFrame.focus?.();
      } else if (msg.type === 'nds-error') {
        loader?.classList.add('hidden');
        this.showToast(msg.message || 'Nintendo DS core failed to start');
      } else if (msg.type === 'nds-state-saved') {
        if (this.pendingNdsSaveResolve) {
          this.pendingNdsSaveResolve(msg.stateBytes ? new Uint8Array(msg.stateBytes) : null);
          this.pendingNdsSaveResolve = null;
        }
      } else if (msg.type === 'nds-state-loaded') {
        this.showToast('NDS Save State loaded!');
      } else if (msg.type === 'nds-state-error') {
        if (this.pendingNdsSaveResolve) {
          this.pendingNdsSaveResolve(null);
          this.pendingNdsSaveResolve = null;
        }
        this.showToast('Save state operation failed');
      } else if (msg.type === 'nds-key-visual') {
        const code = String(msg.code || '');
        const hit = this.getNdsActionForCode(code);
        if (hit && typeof hit.btnIdx === 'number') {
          const pressed = Boolean(msg.pressed);
          this.setNdsVisualSource(hit.btnIdx, 'iframe-kbd', pressed);
          if (!pressed) {
            this.sendNdsButtonInput(hit.btnIdx, `kbd:${code}`, false);
          }
        }
      } else if (msg.type === 'nds-key-visual-clear') {
        for (const idx of Object.values(NDS_ACTION_TO_BTN)) {
          this.setNdsVisualSource(idx, 'iframe-kbd', false);
        }
      } else if (msg.type === 'nds-hotkey') {
        const code = String(msg.code || '');
        const key = String(msg.key || '');
        const swapCode = getActiveKeybindings().nds.swapScreen;
        if (code === swapCode) {
          document.getElementById('nds-swap-screen-btn')?.click();
        } else if (key === '[') {
          this.stepSpeed('down');
        } else if (key === ']') {
          this.stepSpeed('up');
        } else if (key === '\\') {
          this.setSpeed(1.0);
        }
      }
    };

    window.addEventListener('message', this.ndsMessageListener);
    ndsFrame.src = `/emulators/nds/player.html?_t=${Date.now()}`;

    // Fail-safe auto hide loader if core boots silently
    setTimeout(() => {
      if (this.activeSystem === 'nds') {
        loader?.classList.add('hidden');
      }
    }, 20000);
  }

  public setSpeed(multiplier: number) {
    this.currentSpeedMultiplier = multiplier;
    (window as any).__emulatorSpeed = multiplier;

    if (this.activeSystem === 'nds') {
      const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
      ndsFrame?.contentWindow?.postMessage(
        { type: 'nds-set-speed', speed: multiplier },
        window.location.origin
      );
    } else {
      const j2meFrame = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
      if (j2meFrame && j2meFrame.contentWindow) {
        try {
          (j2meFrame.contentWindow as any).__emulatorSpeed = multiplier;
        } catch {}
      }
    }

    this.updateSpeedUI();
    this.showToast(`Speed: ${multiplier}x`);
  }

  public stepSpeed(direction: 'up' | 'down') {
    const speeds = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];
    let idx = speeds.indexOf(this.currentSpeedMultiplier);
    if (idx === -1) idx = 2;
    if (direction === 'up' && idx < speeds.length - 1) {
      this.setSpeed(speeds[idx + 1]);
    } else if (direction === 'down' && idx > 0) {
      this.setSpeed(speeds[idx - 1]);
    }
  }

  private normalizeNdsPerfMode(value: string | null | undefined): 'auto' | 'smooth' | 'turbo' | 'quality' {
    if (value === 'smooth' || value === 'turbo' || value === 'quality') return value;
    return 'auto';
  }

  private applyNdsPerfMode(mode: 'auto' | 'smooth' | 'turbo' | 'quality', notify: boolean) {
    this.ndsPerfMode = mode;
    try {
      localStorage.setItem(STORAGE_KEYS.ndsPerfMode, mode);
    } catch {}
    const playerSelect = document.getElementById('nds-perf-select') as HTMLSelectElement | null;
    if (playerSelect && playerSelect.value !== mode) playerSelect.value = mode;
    const defaultSelect = document.getElementById('nds-default-perf-select') as HTMLSelectElement | null;
    if (defaultSelect && defaultSelect.value !== mode) defaultSelect.value = mode;

    if (this.activeSystem === 'nds') {
      const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
      ndsFrame?.contentWindow?.postMessage(
        { type: 'nds-set-perf-mode', mode },
        window.location.origin
      );
    }
    if (notify) {
      const labels: Record<'auto' | 'smooth' | 'turbo' | 'quality', string> = {
        auto: 'Auto (Smooth >32MB & 3D)',
        smooth: 'Smooth (Frameskip 1)',
        turbo: 'Turbo (Max Speed — Skip 2)',
        quality: 'Native Quality (0 Skip)',
      };
      this.showToast(`NDS Performance: ${labels[mode]}`);
    }
  }

  public updateSpeedUI() {
    const badge = document.getElementById('speed-badge-text');
    if (badge) {
      badge.textContent = `${this.currentSpeedMultiplier}x`;
    }
    const ffBtn = document.getElementById('nds-m-ff-btn');
    if (ffBtn) {
      ffBtn.classList.toggle('is-active-toggle', this.currentSpeedMultiplier > 1.01);
    }
  }

  public async stopActiveRunner() {
    if (this.currentRunner) {
      try {
        await this.currentRunner.stop();
      } catch (e) {
        console.warn('[DosPlayZone] Error stopping runner:', e);
      }
      this.currentRunner = null;
    }

    const j2meFrame = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
    if (j2meFrame) {
      j2meFrame.src = 'about:blank';
    }

    const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
    if (ndsFrame) {
      ndsFrame.src = 'about:blank';
    }

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }

  // Upload Handlers (.jar / .jad only)
  private setupUploadHandlers() {
    const openBtn = document.getElementById('open-upload-btn');
    const sidebarUploadBtn = document.getElementById('sidebar-upload-btn');
    const libraryUploadBtn = document.getElementById('library-upload-trigger-btn');
    const heroBannerUploadBtn = document.getElementById('hero-banner-upload-btn');
    const closeBtn = document.getElementById('close-upload-btn');
    const modal = document.getElementById('upload-modal');
    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('rom-file-input') as HTMLInputElement | null;
    const fileInfoBox = document.getElementById('file-info-box');
    const fileNameEl = document.getElementById('detected-filename');
    const fileSizeEl = document.getElementById('detected-filesize');
    const launchUploadedBtn = document.getElementById('launch-uploaded-btn');

    let currentFile: File | null = null;

    const openModal = () => {
      modal?.classList.remove('opacity-0', 'pointer-events-none');
    };

    const closeModal = () => {
      modal?.classList.add('opacity-0', 'pointer-events-none');
    };

    openBtn?.addEventListener('click', openModal);
    sidebarUploadBtn?.addEventListener('click', openModal);
    libraryUploadBtn?.addEventListener('click', openModal);
    heroBannerUploadBtn?.addEventListener('click', openModal);
    closeBtn?.addEventListener('click', closeModal);

    modal?.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    dropzone?.addEventListener('click', (e) => {
      if (e.target !== fileInput) {
        fileInput?.click();
      }
    });

    fileInput?.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    dropzone?.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('border-[#0075ff]', 'bg-[#292929]');
    });

    dropzone?.addEventListener('dragleave', () => {
      dropzone.classList.remove('border-[#0075ff]', 'bg-[#292929]');
    });

    dropzone?.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-[#0075ff]', 'bg-[#292929]');
      if (e.dataTransfer && e.dataTransfer.files.length > 0) {
        handleFile(e.dataTransfer.files[0]);
      }
    });

    fileInput?.addEventListener('change', () => {
      if (fileInput.files && fileInput.files.length > 0) {
        handleFile(fileInput.files[0]);
      }
    });

    const handleFile = async (file: File) => {
      currentFile = file;
      const detected = await this.detectFileSystem(file);
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const unsupportedBox = document.getElementById('unsupported-format-box');
      const unsupportedText = document.getElementById('unsupported-format-text');
      const badgeEl = document.getElementById('detected-badge');
      const coreLabelEl = document.getElementById('detected-core-label');
      const launchLabelEl = document.getElementById('launch-uploaded-label');

      if (!detected) {
        if (unsupportedBox) {
          unsupportedBox.classList.remove('hidden');
          if (unsupportedText) {
            unsupportedText.textContent = `".${ext.toUpperCase()}" format is not supported. Select a Nintendo DS (.nds, .zip, .7z) or Java (.jar, .jad) file.`;
          }
        }
        fileInfoBox?.classList.add('hidden');
        return;
      }

      unsupportedBox?.classList.add('hidden');
      (fileInfoBox as any).dataset.detectedSystem = detected;

      if (badgeEl) {
        badgeEl.textContent = detected === 'nds' ? 'NDS' : 'JAVA';
        badgeEl.classList.toggle('text-[#0075ff]', detected === 'nds');
        badgeEl.classList.toggle('text-[#00ff66]', detected === 'java');
      }
      if (coreLabelEl) {
        coreLabelEl.textContent = detected === 'nds' ? 'DeSmuME 2015 NDS' : 'Java J2ME Core';
      }
      if (launchLabelEl) {
        launchLabelEl.textContent = detected === 'nds' ? 'Launch Nintendo DS Game' : 'Launch Java Game in Browser';
      }

      if (fileNameEl) fileNameEl.textContent = file.name;
      const sizeStr =
        file.size < 1024 * 1024
          ? `${(file.size / 1024).toFixed(1)} KB`
          : `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
      if (fileSizeEl) fileSizeEl.textContent = sizeStr;

      fileInfoBox?.classList.remove('hidden');
    };

    launchUploadedBtn?.addEventListener('click', () => {
      if (!currentFile) return;
      const detected = ((fileInfoBox as any)?.dataset?.detectedSystem || 'java') as GameSystem;
      closeModal();
      this.launchGame({
        title: currentFile.name.replace(/\.(nds|zip|7z|jar|jad)$/i, ''),
        system: detected,
        fileOrUrl: currentFile,
      });
    });
  }

  // Player Toolbar Controls
  private setupPlayerControls() {
    const exitBtn = document.getElementById('exit-player-btn');
    const modal = document.getElementById('player-modal');
    const crtBtn = document.getElementById('toggle-crt-btn');
    const audioBtn = document.getElementById('toggle-audio-btn');
    const fullBtn = document.getElementById('toggle-fullscreen-btn');
    const saveBtn = document.getElementById('save-state-btn');
    const loadBtn = document.getElementById('load-state-btn');
    const restartBtn = document.getElementById('restart-game-btn');
    const nokiaFrame = document.getElementById('nokia-screen-frame');

    const ndsScreenFrame = document.getElementById('nds-screen-frame');

    exitBtn?.addEventListener('click', async () => {
      this.clearAllNdsButtonStates();
      this.stopNdsGamepadVisualLoop();
      this.activeSystem = null;
      await this.stopActiveRunner();
      document.documentElement.classList.remove('overflow-hidden');
      document.body.classList.remove('overflow-hidden');
      document.getElementById('retro-toast')?.classList.remove('nds-mobile-toast');
      modal?.classList.remove('nds-mobile-active');
      document.getElementById('nds-console-screen')?.classList.add('hidden');
      document.getElementById('nokia-mobile-screen')?.classList.remove('hidden');
      modal?.classList.add('opacity-0', 'pointer-events-none');
      this.showToast('Exited to game library');
    });

    // Speed Controls
    const speedDownBtn = document.getElementById('speed-down-btn');
    const speedUpBtn = document.getElementById('speed-up-btn');
    const speedToggleBtn = document.getElementById('speed-toggle-btn');
    const speedMenu = document.getElementById('speed-dropdown-menu');

    speedDownBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.stepSpeed('down');
    });

    speedUpBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.stepSpeed('up');
    });

    const renderSpeedMenu = () => {
      if (!speedMenu) return;
      speedMenu.innerHTML = '';

      const title = document.createElement('div');
      title.className = 'px-2 py-1 text-[11px] font-semibold text-[#888888] uppercase tracking-wider border-b border-white/10 mb-1';
      title.textContent = this.activeSystem === 'nds' ? 'Nintendo DS Speed' : 'Java (J2ME) Speed';
      speedMenu.appendChild(title);

      const options = [
        { label: '0.5x Slow Motion', speed: 0.5, desc: 'For games running too fast' },
        { label: '0.75x Relaxed', speed: 0.75, desc: 'Smoothed frame pacing' },
        {
          label: this.activeSystem === 'nds' ? '1.0x Normal (60 FPS)' : '1.0x Normal (30 FPS)',
          speed: 1.0,
          desc: this.activeSystem === 'nds' ? 'Native Nintendo DS speed' : 'Authentic Nokia phone speed',
        },
        { label: '1.25x Brisk', speed: 1.25, desc: 'Enhanced responsiveness' },
        { label: '1.5x Fast', speed: 1.5, desc: 'Fast-paced action' },
        { label: '2.0x Turbo', speed: 2.0, desc: 'Double execution speed' },
      ];

      options.forEach((opt) => {
        const btn = document.createElement('button');
        btn.className = `w-full px-2.5 py-1.5 rounded-[6px] text-left hover:bg-white/10 transition flex flex-col cursor-pointer ${
          this.currentSpeedMultiplier === opt.speed ? 'bg-[#f59e0b]/20 text-[#f59e0b]' : 'text-[#e5e5e5]'
        }`;
        btn.innerHTML = `<span class="font-medium text-[12px]">${opt.label}</span><span class="text-[10px] text-[#888888]">${opt.desc}</span>`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.setSpeed(opt.speed);
          speedMenu.classList.add('hidden');
        });
        speedMenu.appendChild(btn);
      });
    };

    speedToggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!speedMenu) return;
      if (speedMenu.classList.contains('hidden')) {
        renderSpeedMenu();
        speedMenu.classList.remove('hidden');
      } else {
        speedMenu.classList.add('hidden');
      }
    });

    document.addEventListener('click', (e) => {
      if (speedMenu && !speedMenu.classList.contains('hidden')) {
        if (!speedMenu.contains(e.target as Node) && !speedToggleBtn?.contains(e.target as Node)) {
          speedMenu.classList.add('hidden');
        }
      }
    });

    document.getElementById('open-modal-controls-btn')?.addEventListener('click', () => {
      const controlsModal = document.getElementById('controls-modal');
      controlsModal?.classList.remove('opacity-0', 'pointer-events-none');
    });

    // Global Keyboard Handler: Speed Shortcuts & Java J2ME Input
    const isControlsModalOpen = () => {
      const cm = document.getElementById('controls-modal');
      return Boolean(cm && !cm.classList.contains('opacity-0'));
    };

    window.addEventListener(
      'keydown',
      (e) => {
        const playerModal = document.getElementById('player-modal');
        if (!playerModal || playerModal.classList.contains('opacity-0')) return;
        if (isControlsModalOpen()) return;

        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
          return;
        }

        if (e.key === '[') {
          e.preventDefault();
          this.stepSpeed('down');
          return;
        }
        if (e.key === ']') {
          e.preventDefault();
          this.stepSpeed('up');
          return;
        }
        if (e.key === '\\') {
          e.preventDefault();
          this.setSpeed(1.0);
          return;
        }

        if (this.activeSystem === 'nds') {
          const hit = this.getNdsActionForCode(e.code);
          if (hit?.isSwap) {
            e.preventDefault();
            if (!e.repeat) document.getElementById('nds-swap-screen-btn')?.click();
            return;
          }
          if (hit && typeof hit.btnIdx === 'number') {
            e.preventDefault();
            if (!e.repeat) {
              this.sendNdsButtonInput(hit.btnIdx, `kbd:${e.code}`, true);
            }
            return;
          }
          return;
        }

        if (this.activeSystem !== 'java') return;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          e.preventDefault();
        }
        const mapped = this.mapPcKeyToNokia(e.code, e.key);
        if (mapped) {
          this.sendJ2MEKey(mapped, true);
        }
      },
      { passive: false }
    );

    window.addEventListener('keyup', (e) => {
      const playerModal = document.getElementById('player-modal');
      if (!playerModal || playerModal.classList.contains('opacity-0')) return;
      if (isControlsModalOpen()) return;

      if (this.activeSystem === 'nds') {
        const hit = this.getNdsActionForCode(e.code);
        if (hit && typeof hit.btnIdx === 'number') {
          this.sendNdsButtonInput(hit.btnIdx, `kbd:${e.code}`, false);
        }
        return;
      }

      if (this.activeSystem !== 'java') return;

      const mapped = this.mapPcKeyToNokia(e.code, e.key);
      if (mapped) {
        this.sendJ2MEKey(mapped, false);
      }
    });

    crtBtn?.addEventListener('click', () => {
      this.isCrtEnabled = !this.isCrtEnabled;
      nokiaFrame?.classList.remove('crt-phosphor');
      nokiaFrame?.classList.toggle('crt-effect', this.isCrtEnabled);
      ndsScreenFrame?.classList.remove('crt-phosphor');
      ndsScreenFrame?.classList.toggle('crt-effect', this.isCrtEnabled);
      this.showToast(this.isCrtEnabled ? 'CRT Scanlines: ON' : 'CRT Scanlines: OFF');
    });

    audioBtn?.addEventListener('click', () => {
      this.isMuted = !this.isMuted;
      audioBtn.classList.toggle('text-[#f87171]', this.isMuted);
      const effectiveVol = this.isMuted ? 0 : this.masterVolume;
      const j2meFrame = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
      j2meFrame?.contentWindow?.postMessage(
        { type: 'set-volume', volume: effectiveVol },
        '*'
      );
      const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
      ndsFrame?.contentWindow?.postMessage(
        { type: 'nds-set-volume', volume: effectiveVol },
        window.location.origin
      );
      this.showToast(this.isMuted ? 'Sound Muted' : 'Sound Restored');
    });

    fullBtn?.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        modal?.requestFullscreen().catch(() => {});
        this.showToast('Fullscreen Mode');
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });

    document.addEventListener('fullscreenchange', () => {
      const isFull = !!document.fullscreenElement;
      const fullSpan = fullBtn?.querySelector('span');
      if (fullSpan) fullSpan.textContent = isFull ? 'Exit Full' : 'Full';
    });

    saveBtn?.addEventListener('click', async () => {
      if (this.activeSystem === 'nds') {
        const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
        if (!ndsFrame?.contentWindow) return;
        const stateBytes = await new Promise<Uint8Array | null>((resolve) => {
          this.pendingNdsSaveResolve = resolve;
          ndsFrame.contentWindow!.postMessage(
            { type: 'nds-save-state', requestId: Date.now() },
            window.location.origin
          );
          setTimeout(() => {
            if (this.pendingNdsSaveResolve) {
              this.pendingNdsSaveResolve(null);
              this.pendingNdsSaveResolve = null;
            }
          }, 4000);
        });
        if (!stateBytes) {
          this.showToast('Wait for NDS game to finish booting before saving');
          return;
        }
        this.lastNdsStateBytes = stateBytes;
        const payloadBase64 = uint8ToBase64(stateBytes);
        if (this.activeLaunchOptions) {
          await recordSaveSlot(
            this.activeLaunchOptions.gameId || this.activeLaunchOptions.title,
            this.activeLaunchOptions.title,
            'nds',
            'Nintendo DS Save State',
            payloadBase64
          );
        }
        this.showToast('Nintendo DS save state stored in IndexedDB!');
        return;
      }

      if (this.activeLaunchOptions) {
        await recordSaveSlot(
          this.activeLaunchOptions.gameId || this.activeLaunchOptions.title,
          this.activeLaunchOptions.title,
          'java'
        );
      }
      this.showToast('Java save snapshot stored in IndexedDB!');
    });

    loadBtn?.addEventListener('click', async () => {
      if (this.activeSystem === 'nds') {
        const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
        if (!ndsFrame?.contentWindow) return;
        let stateBytes = this.lastNdsStateBytes;
        if (!stateBytes && this.activeLaunchOptions) {
          const targetId = this.activeLaunchOptions.gameId || this.activeLaunchOptions.title;
          const slots = await listSaveSlots();
          const match = slots.find((s) => s.system === 'nds' && s.gameId === targetId && s.payloadBase64);
          if (match?.payloadBase64) {
            stateBytes = base64ToUint8(match.payloadBase64);
            this.lastNdsStateBytes = stateBytes;
          }
        }
        if (!stateBytes) {
          this.showToast('No NDS save state found yet — click Save first');
          return;
        }
        ndsFrame.contentWindow.postMessage(
          { type: 'nds-load-state', stateBytes, requestId: Date.now() },
          window.location.origin
        );
        return;
      }
      this.showToast('Save slot loaded!');
    });

    restartBtn?.addEventListener('click', async () => {
      if (this.activeSystem === 'nds') {
        this.showToast('Rebooting Nintendo DS core...');
        const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
        ndsFrame?.contentWindow?.postMessage({ type: 'nds-restart' }, window.location.origin);
        return;
      }
      this.showToast('Rebooting Java (J2ME) core...');
      if (this.activeLaunchOptions) {
        const launchOpts = { ...this.activeLaunchOptions };
        await this.stopActiveRunner();
        setTimeout(() => {
          this.launchGame(launchOpts);
        }, 250);
        return;
      }
      const gameTitle = document.getElementById('player-game-title')?.textContent || 'Java Game';
      await this.stopActiveRunner();
      setTimeout(() => {
        this.launchGame({ title: gameTitle, system: 'java' });
      }, 250);
    });

    // NDS Quick Toolbar Controls (Screen Layout, Swap, Core Switch, Mic, Virtual Pad)
    document.querySelectorAll('.nds-layout-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const layout = btn.getAttribute('data-nds-layout') || 'top/bottom';
        this.applyNdsLayoutUi(layout);
        try {
          localStorage.setItem(STORAGE_KEYS.ndsLayout, layout);
        } catch {}
        const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
        ndsFrame?.contentWindow?.postMessage(
          { type: 'nds-set-layout', layout },
          window.location.origin
        );
      });
    });

    const swapScreens = () => {
      const next =
        this.ndsLayout === 'top/bottom'
          ? 'bottom/top'
          : this.ndsLayout === 'bottom/top'
          ? 'top/bottom'
          : this.ndsLayout === 'top only'
          ? 'bottom only'
          : this.ndsLayout === 'bottom only'
          ? 'top only'
          : this.ndsLayout === 'left/right'
          ? 'right/left'
          : this.ndsLayout === 'right/left'
          ? 'left/right'
          : this.ndsCurrentMode === 'mobile-landscape'
          ? 'left/right'
          : 'top/bottom';
      this.applyNdsLayoutUi(next);
      const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
      ndsFrame?.contentWindow?.postMessage(
        { type: 'nds-set-layout', layout: next },
        window.location.origin
      );
      this.showToast(`Screens: ${next}`);
    };

    document.getElementById('nds-swap-screen-btn')?.addEventListener('click', swapScreens);
    document.getElementById('nds-pc-swap-btn')?.addEventListener('click', swapScreens);
    document.getElementById('nds-m-swap-btn')?.addEventListener('click', swapScreens);

    // Mobile Touch Focus button cycles Dual <-> Bottom Touch Zoom <-> Top Screen Zoom
    document.getElementById('nds-m-touch-btn')?.addEventListener('click', () => {
      const dualDefault = this.ndsCurrentMode === 'mobile-landscape' ? 'left/right' : 'top/bottom';
      const next =
        this.ndsLayout === 'bottom only'
          ? 'top only'
          : this.ndsLayout === 'top only'
          ? dualDefault
          : 'bottom only';
      this.applyNdsLayoutUi(next);
      const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
      ndsFrame?.contentWindow?.postMessage(
        { type: 'nds-set-layout', layout: next },
        window.location.origin
      );
      const label =
        next === 'bottom only' ? 'Touch Screen Focus' : next === 'top only' ? 'Top Screen Focus' : 'Dual Screen View';
      this.showToast(label);
    });

    // Mobile Fast Forward toggle (1x <-> 2x)
    document.getElementById('nds-m-ff-btn')?.addEventListener('click', () => {
      const nextSpeed = this.currentSpeedMultiplier > 1.01 ? 1.0 : 2.0;
      this.setSpeed(nextSpeed);
    });

    const ndsCoreSelect = document.getElementById('nds-core-select') as HTMLSelectElement | null;
    ndsCoreSelect?.addEventListener('change', async () => {
      const nextCore = (ndsCoreSelect.value === 'melonds' ? 'melonds' : 'desmume2015') as 'desmume2015' | 'melonds';
      this.ndsCore = nextCore;
      try {
        localStorage.setItem(STORAGE_KEYS.ndsCore, nextCore);
      } catch {}
      if (this.activeSystem === 'nds' && this.activeLaunchOptions) {
        this.showToast(`Switching NDS core to ${nextCore === 'melonds' ? 'melonDS' : 'DeSmuME 2015'}...`);
        await this.launchGame({ ...this.activeLaunchOptions, core: nextCore });
      }
    });

    const ndsPerfSelect = document.getElementById('nds-perf-select') as HTMLSelectElement | null;
    ndsPerfSelect?.addEventListener('change', () => {
      this.applyNdsPerfMode(this.normalizeNdsPerfMode(ndsPerfSelect.value), true);
    });

    // Pointer-capture multi-touch hold binder (used for L, R, SELECT, START, Mic, and Desktop PC buttons)
    const bindNdsPointerHold = (el: HTMLElement | null, buttonIndex: number, sourcePrefix: string) => {
      if (!el) return;
      const activePointers = new Set<number>();
      const press = (e: PointerEvent) => {
        if (e.button > 0) return;
        e.preventDefault();
        activePointers.add(e.pointerId);
        try {
          el.setPointerCapture(e.pointerId);
        } catch {}
        this.sendNdsButtonInput(buttonIndex, `${sourcePrefix}:${e.pointerId}`, true);
      };
      const release = (e: PointerEvent) => {
        if (!activePointers.has(e.pointerId)) return;
        activePointers.delete(e.pointerId);
        this.sendNdsButtonInput(buttonIndex, `${sourcePrefix}:${e.pointerId}`, false);
      };
      el.addEventListener('pointerdown', press);
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
    };

    bindNdsPointerHold(document.getElementById('nds-mic-btn'), 14, 'toolbar-mic');
    document.querySelectorAll<HTMLElement>('.nds-pc-btn[data-nds-btn]').forEach((btn, i) => {
      const idx = Number(btn.getAttribute('data-nds-btn'));
      if (!Number.isNaN(idx)) {
        bindNdsPointerHold(btn, idx, `pc-${i}`);
      }
    });

    // Mobile discrete buttons (L, R, SELECT, START, Mic; ABXY uses thumb-roll cluster below)
    document.querySelectorAll<HTMLElement>('.nds-vbtn[data-nds-btn]').forEach((btn, i) => {
      if (btn.closest('#nds-m-abxy')) return;
      const idx = Number(btn.getAttribute('data-nds-btn'));
      if (!Number.isNaN(idx)) {
        bindNdsPointerHold(btn, idx, `mob-${i}`);
      }
    });

    // Mobile ABXY Cluster: supports simultaneous multi-touch AND sliding thumb across X/Y/A/B
    const mobileAbxy = document.getElementById('nds-m-abxy');
    if (mobileAbxy) {
      const abxyPointers = new Map<number, number>();
      const abxyButtons = Array.from(mobileAbxy.querySelectorAll<HTMLElement>('.nds-m-face[data-nds-btn]'));
      const hitTestAbxy = (clientX: number, clientY: number): number | null => {
        let bestIdx: number | null = null;
        let bestDist = Infinity;
        for (const btn of abxyButtons) {
          const rect = btn.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const d = Math.hypot(clientX - cx, clientY - cy);
          const maxR = Math.max(rect.width, rect.height) * 0.72;
          if (d <= maxR && d < bestDist) {
            bestDist = d;
            bestIdx = Number(btn.getAttribute('data-nds-btn'));
          }
        }
        return bestIdx;
      };
      const updateAbxyPointer = (e: PointerEvent) => {
        const nextBtn = hitTestAbxy(e.clientX, e.clientY);
        const prevBtn = abxyPointers.get(e.pointerId);
        if (prevBtn !== undefined && prevBtn !== nextBtn) {
          this.sendNdsButtonInput(prevBtn, `abxy:${e.pointerId}`, false);
          abxyPointers.delete(e.pointerId);
        }
        if (nextBtn !== null && !Number.isNaN(nextBtn) && prevBtn !== nextBtn) {
          abxyPointers.set(e.pointerId, nextBtn);
          this.sendNdsButtonInput(nextBtn, `abxy:${e.pointerId}`, true);
        }
      };
      const releaseAbxyPointer = (e: PointerEvent) => {
        const prevBtn = abxyPointers.get(e.pointerId);
        if (prevBtn !== undefined) {
          this.sendNdsButtonInput(prevBtn, `abxy:${e.pointerId}`, false);
          abxyPointers.delete(e.pointerId);
        }
      };
      mobileAbxy.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try {
          mobileAbxy.setPointerCapture(e.pointerId);
        } catch {}
        updateAbxyPointer(e);
      });
      mobileAbxy.addEventListener('pointermove', (e) => {
        if (!abxyPointers.has(e.pointerId) && e.buttons === 0) return;
        e.preventDefault();
        updateAbxyPointer(e);
      });
      mobileAbxy.addEventListener('pointerup', releaseAbxyPointer);
      mobileAbxy.addEventListener('pointercancel', releaseAbxyPointer);
      mobileAbxy.addEventListener('lostpointercapture', releaseAbxyPointer);
    }

    // Mobile Unified 8-Way D-Pad (supports smooth thumb gliding & diagonal movement)
    const mobileDpad = document.getElementById('nds-m-dpad');
    if (mobileDpad) {
      let activeDpadPointer: number | null = null;
      const dirState: Record<'up' | 'down' | 'left' | 'right', boolean> = {
        up: false,
        down: false,
        left: false,
        right: false,
      };
      const applyDpad = (up: boolean, down: boolean, left: boolean, right: boolean) => {
        const pairs: Array<['up' | 'down' | 'left' | 'right', number, boolean]> = [
          ['up', 4, up],
          ['down', 5, down],
          ['left', 6, left],
          ['right', 7, right],
        ];
        for (const [dir, btnIdx, next] of pairs) {
          if (dirState[dir] !== next) {
            dirState[dir] = next;
            this.sendNdsButtonInput(btnIdx, 'm-dpad', next);
          }
        }
      };
      const evaluateDpadPoint = (clientX: number, clientY: number) => {
        const rect = mobileDpad.getBoundingClientRect();
        const dx = clientX - (rect.left + rect.width / 2);
        const dy = clientY - (rect.top + rect.height / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < rect.width * 0.11) {
          applyDpad(false, false, false, false);
          return;
        }
        const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
        const right = deg >= -67.5 && deg <= 67.5;
        const down = deg >= 22.5 && deg <= 157.5;
        const left = deg >= 112.5 || deg <= -112.5;
        const up = deg >= -157.5 && deg <= -22.5;
        applyDpad(up, down, left, right);
      };
      const releaseDpad = (e: PointerEvent) => {
        if (activeDpadPointer !== e.pointerId) return;
        activeDpadPointer = null;
        applyDpad(false, false, false, false);
      };
      mobileDpad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        activeDpadPointer = e.pointerId;
        try {
          mobileDpad.setPointerCapture(e.pointerId);
        } catch {}
        evaluateDpadPoint(e.clientX, e.clientY);
      });
      mobileDpad.addEventListener('pointermove', (e) => {
        if (activeDpadPointer !== e.pointerId) return;
        e.preventDefault();
        evaluateDpadPoint(e.clientX, e.clientY);
      });
      mobileDpad.addEventListener('pointerup', releaseDpad);
      mobileDpad.addEventListener('pointercancel', releaseDpad);
      mobileDpad.addEventListener('lostpointercapture', releaseDpad);
    }

    // Desktop PC Controller Deck Show/Hide Toggle
    const toggleDesktopPadBtn = document.getElementById('nds-toggle-pad-btn');
    toggleDesktopPadBtn?.addEventListener('click', () => {
      this.ndsDesktopPadHidden = !this.ndsDesktopPadHidden;
      const consoleScreen = document.getElementById('nds-console-screen');
      if (consoleScreen) {
        consoleScreen.setAttribute('data-pc-pad-hidden', this.ndsDesktopPadHidden ? 'true' : 'false');
      }
      toggleDesktopPadBtn.setAttribute('aria-pressed', this.ndsDesktopPadHidden ? 'false' : 'true');
      toggleDesktopPadBtn.classList.toggle('bg-[#0075ff]/20', !this.ndsDesktopPadHidden);
      toggleDesktopPadBtn.classList.toggle('border-[#0075ff]/40', !this.ndsDesktopPadHidden);
      toggleDesktopPadBtn.classList.toggle('bg-[#292929]', this.ndsDesktopPadHidden);
      toggleDesktopPadBtn.classList.toggle('border-white/10', this.ndsDesktopPadHidden);
    });

    // Automatic Orientation & Viewport Reflow Listeners (Portrait <-> Landscape Auto-Switch)
    const scheduleOrientationSync = () => {
      this.syncNdsViewportLayout(true);
      if (this.ndsOrientationTimer !== null) {
        window.clearTimeout(this.ndsOrientationTimer);
      }
      this.ndsOrientationTimer = window.setTimeout(() => {
        this.ndsOrientationTimer = null;
        this.syncNdsViewportLayout(true);
      }, 120);
    };

    window.addEventListener('resize', scheduleOrientationSync);
    window.addEventListener('orientationchange', scheduleOrientationSync);
    try {
      window.screen?.orientation?.addEventListener?.('change', scheduleOrientationSync);
      window.matchMedia?.('(orientation: landscape)')?.addEventListener?.('change', scheduleOrientationSync);
    } catch {}
    window.addEventListener('blur', () => {
      if (this.activeSystem === 'nds') {
        this.clearAllNdsButtonStates();
      }
    });

    this.refreshNdsKeybindings();
    this.syncNdsViewportLayout(false);

    // Nokia Keypad Interactive Buttons: down/up events & tactile click tone
    document.querySelectorAll('.nokia-btn').forEach((btn) => {
      const target = btn as HTMLElement;
      const key = target.getAttribute('data-key');
      if (!key) return;

      const handlePressDown = (e: Event) => {
        e.preventDefault();
        this.sendJ2MEKey(key, true);

        if (!this.isMuted && this.masterVolume > 0) {
          try {
            const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(key === 'fire' ? 880 : 540, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.04 * this.masterVolume, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.08);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.08);
          } catch {}
        }
      };

      const handlePressUp = (e: Event) => {
        e.preventDefault();
        this.sendJ2MEKey(key, false);
      };

      target.addEventListener('mousedown', handlePressDown);
      target.addEventListener('mouseup', handlePressUp);
      target.addEventListener('mouseleave', handlePressUp);
      target.addEventListener('touchstart', handlePressDown, { passive: false });
      target.addEventListener('touchend', handlePressUp, { passive: false });
    });
  }

  // Comprehensive Library Display, Filter & Sort Engine
  public updateLibraryDisplay() {
    const systemBtns = document.querySelectorAll('.lib-system-btn');
    const filterBtns = document.querySelectorAll('.lib-filter-btn');
    const tagPills = document.querySelectorAll('.lib-tag-pill');
    const genreSelect = document.getElementById('genre-filter-select') as HTMLSelectElement | null;
    const yearSelect = document.getElementById('year-filter-select') as HTMLSelectElement | null;
    const sortSelect = document.getElementById('sort-order-select') as HTMLSelectElement | null;
    const searchInput = document.getElementById('library-search-input') as HTMLInputElement | null;
    const clearSearchBtn = document.getElementById('clear-lib-search-btn');
    const resetFiltersBtn = document.getElementById('reset-all-filters-btn');
    const chipsBar = document.getElementById('active-filter-chips-bar');
    const chipsContainer = document.getElementById('filter-chips-container');
    const emptyState = document.getElementById('empty-library-state');
    const libCountSpan = document.querySelector('#library-titles-count span');
    const countBadge = document.querySelector('#library h2 span');
    const cards = document.querySelectorAll('.game-card');
    const grid = document.getElementById('games-grid');

    if (genreSelect && genreSelect.value !== this.libState.genreCategory) {
      genreSelect.value = this.libState.genreCategory;
    }
    if (yearSelect && yearSelect.value !== this.libState.era) {
      yearSelect.value = this.libState.era;
    }
    if (sortSelect && sortSelect.value !== this.libState.sort) {
      sortSelect.value = this.libState.sort;
    }
    if (searchInput && searchInput.value !== this.libState.search) {
      searchInput.value = this.libState.search;
    }

    if (clearSearchBtn) {
      if (this.libState.search) {
        clearSearchBtn.classList.remove('hidden');
      } else {
        clearSearchBtn.classList.add('hidden');
      }
    }

    // Sync Console System Tabs Active State
    systemBtns.forEach((b) => {
      const btnSys = b.getAttribute('data-system-tab');
      if (btnSys === this.libState.system) {
        b.classList.add('bg-[#0075ff]', 'text-[#ffffff]');
        b.classList.remove('text-[#999999]');
      } else {
        b.classList.remove('bg-[#0075ff]', 'text-[#ffffff]');
        b.classList.add('text-[#999999]');
      }
    });

    // Sync Quick Genre Category Tabs Active State
    filterBtns.forEach((b) => {
      const btnGenre = b.getAttribute('data-genre-tab');
      if (btnGenre === this.libState.genreCategory) {
        b.classList.add('bg-[#292929]', 'text-[#ffffff]');
        b.classList.remove('text-[#999999]');
      } else {
        b.classList.remove('bg-[#292929]', 'text-[#ffffff]');
        b.classList.add('text-[#999999]');
      }
    });

    // Update Tag Pills Active State
    tagPills.forEach((pill) => {
      const pTag = pill.getAttribute('data-tag');
      if (pTag === this.libState.tag) {
        pill.classList.add('bg-[#0075ff]', 'text-[#ffffff]', 'border-transparent');
        pill.classList.remove('bg-[#212121]', 'text-[#999999]');
      } else {
        pill.classList.remove('bg-[#0075ff]', 'text-[#ffffff]', 'border-transparent');
        pill.classList.add('bg-[#212121]', 'text-[#999999]');
      }
    });

    // Filter & Sort Engine with Pagination
    const q = this.libState.search.toLowerCase().trim();
    const isLibrary = Boolean(grid);
    const libraryCards =
      isLibrary && grid
        ? (Array.from(grid.querySelectorAll('.game-card')) as HTMLElement[])
        : (Array.from(cards) as HTMLElement[]);

    libraryCards.forEach((cardEl, index) => {
      if (!cardEl.hasAttribute('data-orig-index')) {
        cardEl.setAttribute('data-orig-index', String(index));
      }
    });

    const matchingCards: HTMLElement[] = [];
    const nonMatchingCards: HTMLElement[] = [];
    const favoriteSet = this.libState.favoritesOnly ? new Set(getFavoriteIds()) : null;

    libraryCards.forEach((cardEl) => {
      const cId = cardEl.getAttribute('data-game-id') || '';
      const cSystem = cardEl.getAttribute('data-system') || 'java';
      const cGenreCat = cardEl.getAttribute('data-genre-category') || '';
      const cEra = cardEl.getAttribute('data-era') || '';
      const cTags = (cardEl.getAttribute('data-tags') || '').toLowerCase();
      const cTitle = (cardEl.getAttribute('data-title') || '').toLowerCase();
      const cGenre = (cardEl.getAttribute('data-genre') || '').toLowerCase();
      const cYear = (cardEl.getAttribute('data-year') || '').toLowerCase();
      const cRequiresRom = cardEl.getAttribute('data-requires-rom') === 'true';

      const matchSystem = this.libState.system === 'all' || cSystem === this.libState.system;
      const matchGenre = this.libState.genreCategory === 'all' || cGenreCat === this.libState.genreCategory;
      const matchEra = this.libState.era === 'all' || cEra === this.libState.era;
      const matchTag = this.libState.tag === 'all' || cTags.includes(this.libState.tag.toLowerCase());
      const matchFav = !favoriteSet || favoriteSet.has(cId);
      const matchInstant = !this.libState.instantOnly || !cRequiresRom;
      const matchSearch = !q || cTitle.includes(q) || cGenre.includes(q) || cTags.includes(q) || cYear.includes(q);

      if (matchSystem && matchGenre && matchEra && matchTag && matchFav && matchInstant && matchSearch) {
        matchingCards.push(cardEl);
      } else {
        nonMatchingCards.push(cardEl);
      }
    });

    // Sort matching cards
    const sort = this.libState.sort;
    matchingCards.sort((elA, elB) => {
      if (sort === 'year-desc') {
        return (Number(elB.getAttribute('data-year')) || 0) - (Number(elA.getAttribute('data-year')) || 0);
      } else if (sort === 'year-asc') {
        return (Number(elA.getAttribute('data-year')) || 0) - (Number(elB.getAttribute('data-year')) || 0);
      } else if (sort === 'title-asc') {
        return (elA.getAttribute('data-title') || '').localeCompare(elB.getAttribute('data-title') || '');
      } else if (sort === 'title-desc') {
        return (elB.getAttribute('data-title') || '').localeCompare(elA.getAttribute('data-title') || '');
      } else if (sort === 'rating-desc') {
        return (Number(elB.getAttribute('data-rating')) || 0) - (Number(elA.getAttribute('data-rating')) || 0);
      } else {
        return (Number(elA.getAttribute('data-orig-index')) || 0) - (Number(elB.getAttribute('data-orig-index')) || 0);
      }
    });

    if (grid && libraryCards.length > 0) {
      matchingCards.forEach((card) => {
        if (emptyState) grid.insertBefore(card, emptyState);
        else grid.appendChild(card);
      });
      nonMatchingCards.forEach((card) => {
        if (emptyState) grid.insertBefore(card, emptyState);
        else grid.appendChild(card);
      });
    }

    const totalGames = matchingCards.length;

    if (isLibrary) {
      const totalPages = Math.max(1, Math.ceil(totalGames / this.pageSize));
      if (this.libState.page > totalPages) {
        this.libState.page = totalPages;
      }
      if (this.libState.page < 1) {
        this.libState.page = 1;
      }

      const startIndex = (this.libState.page - 1) * this.pageSize;
      const endIndex = startIndex + this.pageSize;

      matchingCards.forEach((card, idx) => {
        if (idx >= startIndex && idx < endIndex) {
          card.classList.remove('hidden');
          card.style.removeProperty('display');
        } else {
          card.classList.add('hidden');
          card.style.display = 'none';
        }
      });

      nonMatchingCards.forEach((card) => {
        card.classList.add('hidden');
        card.style.display = 'none';
      });

      this.renderPagination(totalGames, totalPages);

      const topPageIndicator = document.getElementById('top-page-indicator');
      if (topPageIndicator) {
        topPageIndicator.innerHTML = `Page <span class="text-[#ffffff] font-medium">${this.libState.page}</span> of <span class="text-[#ffffff] font-medium">${totalPages}</span>`;
      }
    } else {
      matchingCards.forEach((card) => {
        card.classList.remove('hidden');
        card.style.removeProperty('display');
      });
      nonMatchingCards.forEach((card) => {
        card.classList.add('hidden');
        card.style.display = 'none';
      });
    }

    if (emptyState) {
      if (totalGames === 0) {
        emptyState.classList.remove('hidden');
      } else {
        emptyState.classList.add('hidden');
      }
    }

    if (libCountSpan) {
      libCountSpan.textContent = String(totalGames);
    }
    if (countBadge) {
      countBadge.textContent = `${totalGames} Titles`;
    }

    const hasFilter =
      this.libState.system !== 'all' ||
      this.libState.genreCategory !== 'all' ||
      this.libState.era !== 'all' ||
      this.libState.tag !== 'all' ||
      this.libState.favoritesOnly ||
      this.libState.instantOnly ||
      this.libState.search.trim() !== '' ||
      this.libState.sort !== 'featured';

    const instantOnlyBtn = document.getElementById('instant-only-btn');
    if (instantOnlyBtn) {
      instantOnlyBtn.setAttribute('aria-pressed', this.libState.instantOnly ? 'true' : 'false');
      instantOnlyBtn.classList.toggle('bg-[#22c55e]/20', this.libState.instantOnly);
      instantOnlyBtn.classList.toggle('text-[#22c55e]', this.libState.instantOnly);
      instantOnlyBtn.classList.toggle('border-[#22c55e]/40', this.libState.instantOnly);
    }

    const favOnlyBtn = document.getElementById('favorites-only-btn');
    if (favOnlyBtn) {
      favOnlyBtn.setAttribute('aria-pressed', this.libState.favoritesOnly ? 'true' : 'false');
      favOnlyBtn.classList.toggle('bg-rose-500/20', this.libState.favoritesOnly);
      favOnlyBtn.classList.toggle('text-rose-300', this.libState.favoritesOnly);
      favOnlyBtn.classList.toggle('border-rose-500/40', this.libState.favoritesOnly);
    }

    if (resetFiltersBtn) {
      if (hasFilter) {
        resetFiltersBtn.classList.remove('hidden');
        resetFiltersBtn.classList.add('flex');
      } else {
        resetFiltersBtn.classList.add('hidden');
        resetFiltersBtn.classList.remove('flex');
      }
    }

    if (chipsBar && chipsContainer) {
      if (hasFilter) {
        chipsBar.classList.remove('hidden');
        chipsBar.classList.add('flex');
        chipsContainer.innerHTML = '';

        const createChip = (label: string, onRemove: () => void) => {
          const chip = document.createElement('div');
          chip.className = 'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-[#292929] border border-white/10 text-[11px] text-[#ffffff]';
          chip.innerHTML = `<span>${label}</span><button type="button" class="text-[#999999] hover:text-[#ffffff] cursor-pointer ml-0.5 leading-none text-[13px] font-bold">×</button>`;
          chip.querySelector('button')?.addEventListener('click', onRemove);
          chipsContainer.appendChild(chip);
        };

        if (this.libState.system !== 'all') {
          const sysLabel = this.libState.system === 'nds' ? 'Nintendo DS' : 'Java (J2ME)';
          createChip(`Console: ${sysLabel}`, () => {
            this.libState.system = 'all';
            this.libState.page = 1;
            this.updateLibraryDisplay();
          });
        }

        if (this.libState.favoritesOnly) {
          createChip('Favorites Only', () => {
            this.libState.favoritesOnly = false;
            this.libState.page = 1;
            this.updateLibraryDisplay();
          });
        }

        if (this.libState.instantOnly) {
          createChip('Instant Play Only', () => {
            this.libState.instantOnly = false;
            this.libState.page = 1;
            this.updateLibraryDisplay();
          });
        }

        if (this.libState.genreCategory !== 'all') {
          const genreLabels: Record<string, string> = {
            'action-adventure': 'Action & Adventure',
            'arcade-racing': 'Arcade & Racing',
            'action-fps': 'Shooters & Action',
            platformer: 'Platformers',
            'classic-arcade': 'Classic Arcade',
            'strategy-rpg': 'Strategy & RPG',
            'puzzle-strategy': 'Puzzle & Strategy',
            'rpg-adventure': 'RPG Adventure',
            fighting: 'Fighting',
          };
          createChip(`Genre: ${genreLabels[this.libState.genreCategory] || this.libState.genreCategory}`, () => {
            this.libState.genreCategory = 'all';
            this.libState.page = 1;
            this.updateLibraryDisplay();
          });
        }

        if (this.libState.era !== 'all') {
          createChip(`Era: ${this.libState.era}`, () => {
            this.libState.era = 'all';
            this.libState.page = 1;
            this.updateLibraryDisplay();
          });
        }

        if (this.libState.tag !== 'all') {
          createChip(`Tag: #${this.libState.tag}`, () => {
            this.libState.tag = 'all';
            this.libState.page = 1;
            this.updateLibraryDisplay();
          });
        }

        if (this.libState.search.trim() !== '') {
          createChip(`Search: "${this.libState.search}"`, () => {
            this.libState.search = '';
            if (searchInput) searchInput.value = '';
            this.libState.page = 1;
            this.updateLibraryDisplay();
          });
        }
      } else {
        chipsBar.classList.add('hidden');
        chipsBar.classList.remove('flex');
        chipsContainer.innerHTML = '';
      }
    }

    if (window.location.pathname.includes('/library')) {
      const params = new URLSearchParams();
      if (this.libState.system !== 'all') params.set('system', this.libState.system);
      if (this.libState.genreCategory !== 'all') params.set('genre', this.libState.genreCategory);
      if (this.libState.era !== 'all') params.set('era', this.libState.era);
      if (this.libState.tag !== 'all') params.set('tag', this.libState.tag);
      if (this.libState.favoritesOnly) params.set('favorites', '1');
      if (this.libState.instantOnly) params.set('instant', '1');
      if (this.libState.search.trim() !== '') params.set('q', this.libState.search.trim());
      if (this.libState.sort !== 'featured') params.set('sort', this.libState.sort);
      if (this.libState.page > 1) params.set('page', String(this.libState.page));
      const qs = params.toString();
      window.history.replaceState(null, '', qs ? `/library?${qs}` : '/library');
    }
  }

  private renderPagination(totalGames: number, totalPages: number) {
    const paginationEl = document.getElementById('library-pagination');
    if (!paginationEl) return;

    paginationEl.setAttribute('data-total-pages', String(totalPages));

    if (totalGames === 0) {
      paginationEl.classList.add('hidden');
      paginationEl.classList.remove('flex');
      return;
    }

    paginationEl.classList.remove('hidden');
    paginationEl.classList.add('flex');

    const prevBtn = document.getElementById('pagination-prev-btn') as HTMLButtonElement | null;
    const nextBtn = document.getElementById('pagination-next-btn') as HTMLButtonElement | null;
    const numbersContainer = document.getElementById('pagination-numbers');

    if (prevBtn) prevBtn.disabled = this.libState.page <= 1;
    if (nextBtn) nextBtn.disabled = this.libState.page >= totalPages;

    if (numbersContainer) {
      const pages = this.getPageNumbers(this.libState.page, totalPages);
      numbersContainer.innerHTML = pages
        .map((item) => {
          if (item === '...') {
            return `<span class="w-7 h-8 flex items-center justify-center text-[12px] text-[#737373] select-none font-medium shrink-0">…</span>`;
          }
          const isActive = item === this.libState.page;
          if (isActive) {
            return `<button type="button" class="page-num-btn min-w-[32px] h-8 px-2 rounded-[7px] text-[12px] font-semibold bg-[#0075ff] text-[#ffffff] border border-transparent shadow-sm shadow-[#0075ff]/20 flex items-center justify-center cursor-default shrink-0" data-page="${item}" aria-current="page">${item}</button>`;
          }
          return `<button type="button" class="page-num-btn min-w-[32px] h-8 px-2 rounded-[7px] text-[12px] font-medium bg-[#212121] hover:bg-[#292929] text-[#999999] hover:text-[#ffffff] border border-white/10 flex items-center justify-center transition-colors cursor-pointer shrink-0" data-page="${item}">${item}</button>`;
        })
        .join('');
    }
  }

  private getPageNumbers(current: number, total: number): (number | string)[] {
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    if (current <= 3) {
      return [1, 2, 3, 4, '...', total];
    }
    if (current >= total - 2) {
      return [1, '...', total - 3, total - 2, total - 1, total];
    }
    return [1, '...', current - 1, current, current + 1, '...', total];
  }

  public goToPage(page: number) {
    const paginationEl = document.getElementById('library-pagination');
    const totalPages = paginationEl ? parseInt(paginationEl.getAttribute('data-total-pages') || '1', 10) : 1;

    if (page < 1 || page > totalPages || page === this.libState.page) return;

    this.libState.page = page;
    this.updateLibraryDisplay();

    const scrollTarget = document.getElementById('library') || document.getElementById('games-grid');
    if (scrollTarget) {
      const targetOffset = scrollTarget.getBoundingClientRect().top + window.pageYOffset - 24;
      window.scrollTo({ top: Math.max(0, targetOffset), behavior: 'smooth' });
    }
  }

  private setupFilterTabs() {
    const systemBtns = document.querySelectorAll('.lib-system-btn');
    const filterBtns = document.querySelectorAll('.lib-filter-btn');
    const tagPills = document.querySelectorAll('.lib-tag-pill');
    const genreSelect = document.getElementById('genre-filter-select') as HTMLSelectElement | null;
    const yearSelect = document.getElementById('year-filter-select') as HTMLSelectElement | null;
    const sortSelect = document.getElementById('sort-order-select') as HTMLSelectElement | null;
    const searchInput = document.getElementById('library-search-input') as HTMLInputElement | null;
    const clearSearchBtn = document.getElementById('clear-lib-search-btn');
    const resetFiltersBtn = document.getElementById('reset-all-filters-btn');
    const emptyResetBtn = document.getElementById('empty-state-reset-btn');
    const cards = document.querySelectorAll('.game-card');

    systemBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const sysTab = (target.getAttribute('data-system-tab') || 'all') as 'all' | GameSystem;
        const isLibraryPage = window.location.pathname.includes('/library');

        if (isLibraryPage) {
          e.preventDefault();
          this.libState.system = sysTab;
          this.libState.page = 1;
          this.updateLibraryDisplay();
        } else {
          window.location.href = sysTab === 'all' ? '/library' : `/library?system=${encodeURIComponent(sysTab)}`;
        }
      });
    });

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const genreTab = target.getAttribute('data-genre-tab') || 'all';
        const isLibraryPage = window.location.pathname.includes('/library');

        if (isLibraryPage) {
          e.preventDefault();
          this.libState.genreCategory = genreTab;
          this.libState.page = 1;
          this.updateLibraryDisplay();
        } else if (target.tagName.toLowerCase() === 'button') {
          window.location.href = genreTab === 'all' ? '/library' : `/library?genre=${encodeURIComponent(genreTab)}`;
        }
      });
    });

    genreSelect?.addEventListener('change', (e) => {
      this.libState.genreCategory = (e.target as HTMLSelectElement).value;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    yearSelect?.addEventListener('change', (e) => {
      this.libState.era = (e.target as HTMLSelectElement).value;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    sortSelect?.addEventListener('change', (e) => {
      this.libState.sort = (e.target as HTMLSelectElement).value;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    tagPills.forEach((pill) => {
      pill.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const tag = target.getAttribute('data-tag') || 'all';
        this.libState.tag = this.libState.tag === tag && tag !== 'all' ? 'all' : tag;
        this.libState.page = 1;
        this.updateLibraryDisplay();
      });
    });

    document.querySelectorAll('.card-tag-btn').forEach((tagBtn) => {
      tagBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = e.currentTarget as HTMLElement;
        const tag = target.getAttribute('data-tag') || 'all';
        this.libState.tag = tag;
        this.libState.page = 1;
        this.updateLibraryDisplay();
        window.scrollTo({ top: 220, behavior: 'smooth' });
      });
    });

    clearSearchBtn?.addEventListener('click', () => {
      this.libState.search = '';
      this.libState.page = 1;
      if (searchInput) searchInput.value = '';
      this.updateLibraryDisplay();
      searchInput?.focus();
    });

    document.getElementById('instant-only-btn')?.addEventListener('click', () => {
      this.libState.instantOnly = !this.libState.instantOnly;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    document.getElementById('favorites-only-btn')?.addEventListener('click', () => {
      this.libState.favoritesOnly = !this.libState.favoritesOnly;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    const resetAll = () => {
      this.libState.system = 'all';
      this.libState.genreCategory = 'all';
      this.libState.era = 'all';
      this.libState.tag = 'all';
      this.libState.favoritesOnly = false;
      this.libState.instantOnly = false;
      this.libState.search = '';
      this.libState.sort = 'featured';
      this.libState.page = 1;
      if (searchInput) searchInput.value = '';
      this.updateLibraryDisplay();
    };

    resetFiltersBtn?.addEventListener('click', resetAll);
    emptyResetBtn?.addEventListener('click', resetAll);

    // Initial Params from URL
    const urlParams = new URLSearchParams(window.location.search);
    const sysParam = urlParams.get('system');
    if (sysParam === 'nds' || sysParam === 'java' || sysParam === 'all') this.libState.system = sysParam;
    if (urlParams.get('genre')) this.libState.genreCategory = urlParams.get('genre')!;
    if (urlParams.get('era')) this.libState.era = urlParams.get('era')!;
    if (urlParams.get('tag')) this.libState.tag = urlParams.get('tag')!;
    if (urlParams.get('favorites') === '1') this.libState.favoritesOnly = true;
    if (urlParams.get('instant') === '1') this.libState.instantOnly = true;
    if (urlParams.get('q')) {
      this.libState.search = urlParams.get('q')!;
      if (searchInput) searchInput.value = this.libState.search;
    }
    if (urlParams.get('sort')) this.libState.sort = urlParams.get('sort')!;
    if (urlParams.get('page')) {
      const p = parseInt(urlParams.get('page') || '1', 10);
      if (!isNaN(p) && p >= 1) this.libState.page = p;
    }

    const prevBtn = document.getElementById('pagination-prev-btn');
    const nextBtn = document.getElementById('pagination-next-btn');
    const numbersContainer = document.getElementById('pagination-numbers');

    prevBtn?.addEventListener('click', () => {
      this.goToPage(this.libState.page - 1);
    });

    nextBtn?.addEventListener('click', () => {
      this.goToPage(this.libState.page + 1);
    });

    numbersContainer?.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('.page-num-btn');
      if (!btn) return;
      const targetPage = parseInt(btn.getAttribute('data-page') || '', 10);
      if (!isNaN(targetPage)) {
        this.goToPage(targetPage);
      }
    });

    window.addEventListener('popstate', () => {
      if (window.location.pathname.includes('/library')) {
        const params = new URLSearchParams(window.location.search);
        const sysParam = params.get('system');
        this.libState.system = sysParam === 'nds' || sysParam === 'java' ? sysParam : 'all';
        this.libState.genreCategory = params.get('genre') || 'all';
        this.libState.era = params.get('era') || 'all';
        this.libState.tag = params.get('tag') || 'all';
        this.libState.favoritesOnly = params.get('favorites') === '1';
        this.libState.instantOnly = params.get('instant') === '1';
        this.libState.search = params.get('q') || '';
        this.libState.sort = params.get('sort') || 'featured';
        this.libState.page = parseInt(params.get('page') || '1', 10) || 1;
        this.updateLibraryDisplay();
      }
    });

    this.updateLibraryDisplay();

    // Update status badges for locally cached NDS ROMs in IndexedDB
    listCachedNdsRomIds()
      .then((cachedIds) => {
        if (!cachedIds.length) return;
        const cachedSet = new Set(cachedIds);
        document.querySelectorAll('.game-card[data-system="nds"]').forEach((card) => {
          const id = card.getAttribute('data-game-id');
          if (id && cachedSet.has(id)) {
            const statusText = card.querySelector('.card-status-text');
            if (statusText) {
              statusText.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-[#22c55e]"></span>Cached .NDS Ready';
              statusText.classList.remove('text-[#999999]', 'text-[#737373]');
              statusText.classList.add('text-[#22c55e]');
            }
          }
        });
      })
      .catch(() => {});

    // Launch Game Click Listeners on cards
    document.querySelectorAll('.launch-game-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = e.currentTarget as HTMLElement;
        const gameId = target.getAttribute('data-game-id') || undefined;
        const matched = gameId ? gamesCatalog.find((g) => g.id === gameId) : undefined;
        const system = ((target.getAttribute('data-system') || matched?.system || 'java') === 'nds'
          ? 'nds'
          : 'java') as GameSystem;
        const title = target.getAttribute('data-game-title') || matched?.title || (system === 'nds' ? 'Nintendo DS Game' : 'Java Game');
        const romUrl = target.getAttribute('data-rom-url') || matched?.romUrl || undefined;
        const executable = target.getAttribute('data-executable') || matched?.executable || undefined;
        this.launchGame({ title, system, gameId, romUrl, executable });
      });
    });

    // Card background click to play
    cards.forEach((card) => {
      card.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        if (
          target.closest('.launch-game-btn') ||
          target.closest('.card-tag-btn') ||
          target.closest('.fav-toggle-btn') ||
          target.closest('a')
        ) {
          return;
        }
        const btn = card.querySelector('.launch-game-btn') as HTMLElement | null;
        if (btn) btn.click();
      });
    });
  }

  // View Switcher Engine (Grid, One-Line / List, Compact)
  private setupViewSwitcher() {
    let savedMode: 'grid' | 'list' | 'compact' = 'grid';
    try {
      const stored = localStorage.getItem('dosplayzone_view_mode');
      if (stored === 'grid' || stored === 'list' || stored === 'compact') {
        savedMode = stored;
      }
    } catch {}

    this.setViewMode(savedMode, false);

    document.querySelectorAll('.view-mode-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const mode = (target.getAttribute('data-view') || 'grid') as 'grid' | 'list' | 'compact';
        this.setViewMode(mode, true);
      });
    });
  }

  public setViewMode(mode: 'grid' | 'list' | 'compact', notify: boolean = true) {
    try {
      localStorage.setItem('dosplayzone_view_mode', mode);
    } catch {}

    document.querySelectorAll('.view-mode-btn').forEach((btn) => {
      const btnMode = btn.getAttribute('data-view');
      if (btnMode === mode) {
        btn.classList.add('is-active', 'bg-[#0075ff]', 'text-[#ffffff]');
        btn.classList.remove('text-[#999999]');
      } else {
        btn.classList.remove('is-active', 'bg-[#0075ff]', 'text-[#ffffff]');
        btn.classList.add('text-[#999999]');
      }
    });

    const labelEl = document.getElementById('current-view-mode-label');
    if (labelEl) {
      const modeLabels = { grid: 'Grid', list: 'One Line', compact: 'Compact' };
      labelEl.textContent = modeLabels[mode] || mode;
    }

    const grids = document.querySelectorAll('#games-grid, .switchable-games-grid');
    grids.forEach((grid) => {
      grid.classList.remove('view-mode-grid', 'view-mode-list', 'view-mode-compact');
      grid.classList.add(`view-mode-${mode}`);
    });

    if (notify) {
      const readable = { grid: 'Grid Cards', list: 'One-Line List', compact: 'Compact View' };
      this.showToast(`Layout: ${readable[mode] || mode}`);
    }
  }

  // Hero Card Switcher & Actions (Nintendo DS & Java J2ME Featured Classics)
  private setupHeroSwitchers() {
    const titleL1 = document.getElementById('hero-title-l1');
    const titleL2 = document.getElementById('hero-title-l2');
    const heroDesc = document.getElementById('hero-desc');
    const heroBadge = document.getElementById('hero-badge-text');
    const heroRuntime = document.getElementById('hero-runtime-label');
    const heroImg = document.getElementById('hero-bg-img') as HTMLImageElement | null;
    const heroBtn = document.getElementById('hero-play-btn') as HTMLElement | null;
    const heroDetailsLink = document.getElementById('hero-details-link') as HTMLAnchorElement | null;

    const presets: Record<
      string,
      {
        l1: string;
        l2: string;
        badge: string;
        runtime: string;
        desc: string;
        img: string;
        gameId: string;
        title: string;
        system: GameSystem;
      }
    > = {
      dscraft: {
        l1: 'Nintendo DS',
        l2: 'DScraft 3D Sandbox',
        badge: 'DeSmuME 2015 • NDS Core',
        runtime: 'Dual-Screen WebAssembly • Instant Play',
        desc: 'Play Nintendo DS (.nds) games right in your browser—start instantly with DScraft 3D voxel building, touch stylus controls, and save states.',
        img: '/images/covers/nds/ds-craft-nds.svg',
        gameId: 'ds-craft-nds',
        title: 'DScraft (Minecraft DS)',
        system: 'nds',
      },
      aperture: {
        l1: 'Portal DS',
        l2: 'Aperture Science 3D',
        badge: 'DeSmuME 2015 • NDS Core',
        runtime: 'Dual-Screen WebAssembly • Instant Play',
        desc: 'Solve 3D portal test chambers with Companion Cubes and custom levels running inside our dual-screen Nintendo DS browser core.',
        img: '/images/covers/nds/aperture-science-ds.svg',
        gameId: 'aperture-science-ds',
        title: 'Aperture Science DS (Portal)',
        system: 'nds',
      },
      bounce: {
        l1: 'Bounce Tales',
        l2: 'Nokia J2ME Adventure',
        badge: 'Java J2ME Core',
        runtime: 'Nokia MIDP 2.0 Runtime',
        desc: 'Roll, jump, and transform through 15 vibrant Nokia levels as Bounce battles the Hypnotoid in classic 240×320 mobile glory.',
        img: '/images/covers/java/bounce-tales.jpg',
        gameId: 'bounce-tales',
        title: 'Bounce Tales (Nokia)',
        system: 'java',
      },
      assassin: {
        l1: "Assassin's Creed",
        l2: 'Brotherhood Mobile',
        badge: 'Gameloft J2ME',
        runtime: 'Nokia MIDP 2.0 Runtime',
        desc: 'Leap across Renaissance rooftops in Rome, master stealth takedowns, and lead the Brotherhood in this iconic Gameloft Java action epic.',
        img: '/images/covers/java/assassins-creed-brotherhood-j2me.jpg',
        gameId: 'assassins-creed-brotherhood-j2me',
        title: "Assassin's Creed Brotherhood (J2ME)",
        system: 'java',
      },
    };

    document.querySelectorAll('.hero-switch-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const key = target.getAttribute('data-game') || 'dscraft';
        const preset = presets[key] || presets.dscraft;

        document.querySelectorAll('.hero-switch-btn').forEach((b) => {
          b.classList.remove('bg-[#292929]', 'text-[#ffffff]', 'border-white/10');
          b.classList.add('bg-transparent', 'text-[#999999]', 'border-transparent');
        });
        target.classList.add('bg-[#292929]', 'text-[#ffffff]', 'border-white/10');
        target.classList.remove('bg-transparent', 'text-[#999999]', 'border-transparent');

        if (titleL1) titleL1.textContent = preset.l1;
        if (titleL2) titleL2.textContent = preset.l2;
        if (heroDesc) heroDesc.textContent = preset.desc;
        if (heroBadge) heroBadge.textContent = preset.badge;
        if (heroRuntime) heroRuntime.textContent = preset.runtime;
        if (heroImg) heroImg.src = preset.img;
        if (heroDetailsLink) heroDetailsLink.href = `/game/${preset.gameId}`;
        if (heroBtn) {
          heroBtn.setAttribute('data-game-id', preset.gameId);
          heroBtn.setAttribute('data-game-title', preset.title);
          heroBtn.setAttribute('data-system', preset.system);
        }
      });
    });

    heroBtn?.addEventListener('click', (e) => {
      const target = e.currentTarget as HTMLElement;
      const gameId = target.getAttribute('data-game-id') || 'ds-craft-nds';
      const title = target.getAttribute('data-game-title') || 'DScraft (Minecraft DS)';
      const system = ((target.getAttribute('data-system') || 'nds') === 'nds' ? 'nds' : 'java') as GameSystem;
      this.launchGame({ title, system, gameId });
    });

    document.getElementById('hero-settings-btn')?.addEventListener('click', () => {
      const modal = document.getElementById('controls-modal');
      modal?.classList.remove('opacity-0', 'pointer-events-none');
    });
  }

  // Controls, Settings & Storage Modal
  private setupControlsModal() {
    const openBtn = document.getElementById('open-controls-btn');
    const modal = document.getElementById('controls-modal');
    const closeBtn = document.getElementById('close-controls-btn');
    const doneBtn = document.getElementById('close-modal-footer-btn');
    const tabBtns = document.querySelectorAll('.config-tab-btn');
    const tabContents = document.querySelectorAll('.config-tab-content');
    const volumeSlider = document.getElementById('volume-slider') as HTMLInputElement | null;
    const volumeVal = document.getElementById('volume-val');

    const openModal = () => {
      modal?.classList.remove('opacity-0', 'pointer-events-none');
    };

    const closeModal = () => {
      modal?.classList.add('opacity-0', 'pointer-events-none');
    };

    openBtn?.addEventListener('click', openModal);
    closeBtn?.addEventListener('click', closeModal);
    doneBtn?.addEventListener('click', closeModal);

    modal?.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    tabBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const tab = target.getAttribute('data-tab');

        tabBtns.forEach((b) => {
          b.classList.remove('bg-[#292929]', 'text-[#ffffff]');
          b.classList.add('text-[#999999]');
        });

        target.classList.add('bg-[#292929]', 'text-[#ffffff]');
        target.classList.remove('text-[#999999]');

        tabContents.forEach((c) => {
          const content = c as HTMLElement;
          if (content.id === `tab-${tab}`) {
            content.classList.remove('hidden');
          } else {
            content.classList.add('hidden');
          }
        });
      });
    });

    // Volume Slider
    const savedVol = localStorage.getItem(STORAGE_KEYS.audioVolume);
    if (savedVol && volumeSlider) {
      volumeSlider.value = savedVol;
      if (volumeVal) volumeVal.textContent = `${savedVol}%`;
      this.masterVolume = parseInt(savedVol, 10) / 100;
    }

    volumeSlider?.addEventListener('input', (e) => {
      const val = (e.target as HTMLInputElement).value;
      if (volumeVal) volumeVal.textContent = `${val}%`;
      this.masterVolume = parseInt(val, 10) / 100;
      localStorage.setItem(STORAGE_KEYS.audioVolume, val);
      const effectiveVol = this.isMuted ? 0 : this.masterVolume;
      const j2meFrame = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
      j2meFrame?.contentWindow?.postMessage(
        { type: 'set-volume', volume: effectiveVol },
        '*'
      );
      const ndsFrame = document.getElementById('nds-frame') as HTMLIFrameElement | null;
      ndsFrame?.contentWindow?.postMessage(
        { type: 'nds-set-volume', volume: effectiveVol },
        window.location.origin
      );
    });

    // Default NDS Core, Screen Layout & Performance Profile Preferences
    const ndsDefaultCoreSelect = document.getElementById('nds-default-core-select') as HTMLSelectElement | null;
    const ndsDefaultLayoutSelect = document.getElementById('nds-default-layout-select') as HTMLSelectElement | null;
    const ndsDefaultPerfSelect = document.getElementById('nds-default-perf-select') as HTMLSelectElement | null;
    try {
      const savedCore = localStorage.getItem(STORAGE_KEYS.ndsCore);
      if (ndsDefaultCoreSelect && (savedCore === 'melonds' || savedCore === 'desmume2015')) {
        ndsDefaultCoreSelect.value = savedCore;
        this.ndsCore = savedCore;
      }
      const savedLayout = localStorage.getItem(STORAGE_KEYS.ndsLayout);
      if (ndsDefaultLayoutSelect && savedLayout) {
        ndsDefaultLayoutSelect.value = savedLayout;
        this.ndsLayout = savedLayout;
      }
      const savedPerf = this.normalizeNdsPerfMode(localStorage.getItem(STORAGE_KEYS.ndsPerfMode));
      this.ndsPerfMode = savedPerf;
      if (ndsDefaultPerfSelect) ndsDefaultPerfSelect.value = savedPerf;
    } catch {}

    ndsDefaultCoreSelect?.addEventListener('change', () => {
      const val = ndsDefaultCoreSelect.value === 'melonds' ? 'melonds' : 'desmume2015';
      this.ndsCore = val;
      try {
        localStorage.setItem(STORAGE_KEYS.ndsCore, val);
      } catch {}
      this.showToast(`Default NDS core: ${val === 'melonds' ? 'melonDS' : 'DeSmuME 2015'}`);
    });

    ndsDefaultLayoutSelect?.addEventListener('change', () => {
      const val = ndsDefaultLayoutSelect.value || 'top/bottom';
      this.ndsLayout = val;
      try {
        localStorage.setItem(STORAGE_KEYS.ndsLayout, val);
      } catch {}
      this.showToast(`Default NDS layout: ${val}`);
    });

    ndsDefaultPerfSelect?.addEventListener('change', () => {
      this.applyNdsPerfMode(this.normalizeNdsPerfMode(ndsDefaultPerfSelect.value), true);
    });

    // CRT Choice Buttons (Scanlines, Clean HD, Green Phosphor)
    const applyCrtMode = (filter: string, notify: boolean) => {
      const nokia = document.getElementById('nokia-screen-frame');
      const ndsFrameWrap = document.getElementById('nds-screen-frame');
      document.querySelectorAll('.crt-choice-btn').forEach((b) => {
        const isActive = b.getAttribute('data-filter') === filter;
        b.classList.toggle('border-[#0075ff]', isActive);
        b.classList.toggle('text-[#ffffff]', isActive);
        b.classList.toggle('border-white/10', !isActive);
        b.classList.toggle('text-[#999999]', !isActive);
      });

      nokia?.classList.remove('crt-effect', 'crt-phosphor');
      ndsFrameWrap?.classList.remove('crt-effect', 'crt-phosphor');
      localStorage.setItem(STORAGE_KEYS.crtMode, filter);

      if (filter === 'scanlines') {
        nokia?.classList.add('crt-effect');
        ndsFrameWrap?.classList.add('crt-effect');
        this.isCrtEnabled = true;
        if (notify) this.showToast('CRT Scanlines applied');
      } else if (filter === 'green') {
        nokia?.classList.add('crt-phosphor');
        ndsFrameWrap?.classList.add('crt-phosphor');
        this.isCrtEnabled = true;
        if (notify) this.showToast('Green Phosphor CRT shader applied');
      } else {
        this.isCrtEnabled = false;
        if (notify) this.showToast('Clean HD display applied');
      }
    };

    const savedCrt = localStorage.getItem(STORAGE_KEYS.crtMode);
    if (savedCrt) applyCrtMode(savedCrt, false);

    document.querySelectorAll('.crt-choice-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const filter = (e.currentTarget as HTMLElement).getAttribute('data-filter') || 'none';
        applyCrtMode(filter, true);
      });
    });
  }
}

if (typeof window !== 'undefined') {
  (window as any).emulatorManager = new EmulatorManager();
}
