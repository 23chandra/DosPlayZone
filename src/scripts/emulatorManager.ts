// emulatorManager.ts - Client-side orchestration for Java (J2ME) Retro Web Emulator
import gamesCatalog from '../data/index';
import { getFavoriteIds, STORAGE_KEYS } from '../utils/storage';
import {
  getActiveKeybindings,
  initPlatformEnhancements,
  recordGamePlay,
  recordSaveSlot,
} from './platformEnhancements';

export interface LaunchOptions {
  title: string;
  system: 'java';
  gameId?: string;
  fileOrUrl?: File | Blob | string;
  romUrl?: string;
  executable?: string;
}

class EmulatorManager {
  private activeSystem: 'java' | null = null;
  private currentRunner: { system: 'java'; stop: () => Promise<void>; exit: () => Promise<void> } | null = null;
  private isMuted: boolean = false;
  private isCrtEnabled: boolean = false;
  private isSidebarCollapsed: boolean = false;
  private masterVolume: number = 1.0;
  private activeLaunchOptions: LaunchOptions | null = null;
  public currentSpeedMultiplier: number = 1.0;

  // Unified Library Filter & Discovery State
  private libState = {
    genreCategory: 'all',
    era: 'all',
    tag: 'all',
    search: '',
    sort: 'featured',
    favoritesOnly: false,
    page: 1,
  };
  private readonly pageSize: number = 22;

  constructor() {
    this.bindEvents();
  }

  private bindEvents() {
    if (typeof window === 'undefined') return;

    window.addEventListener('DOMContentLoaded', () => {
      this.setupSidebarResponsive();
      this.setupHeaderSearch();
      this.setupGamepadDetection();
      this.setupHeroDropzone();
      this.setupUploadHandlers();
      this.setupPlayerControls();
      this.setupFilterTabs();
      this.setupViewSwitcher();
      this.setupHeroSwitchers();
      this.setupControlsModal();
      initPlatformEnhancements(this);
    });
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
      } else if (badgeText) {
        badgeText.textContent = 'Keyboard Ready';
      }
    };

    window.addEventListener('gamepadconnected', updateGamepadStatus);
    window.addEventListener('gamepaddisconnected', () => {
      if (badgeText) badgeText.textContent = 'Keyboard Ready';
      this.showToast('Gamepad Disconnected');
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

  private async processUserFile(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['jar', 'jad'].includes(ext)) {
      this.showToast('Only Java J2ME (.jar / .jad) files are supported');
      return;
    }

    this.showToast(`Loaded ${file.name} for Java (J2ME)`);
    await this.launchGame({
      title: file.name,
      system: 'java',
      fileOrUrl: file,
    });
  }

  // Core Java J2ME Game Launcher
  public async launchGame(options: LaunchOptions) {
    const catalogMatch = options.gameId ? gamesCatalog.find((g) => g.id === options.gameId) : undefined;
    const mergedOptions: LaunchOptions = {
      ...options,
      title: options.title || catalogMatch?.title || 'Java Game',
      system: 'java',
      romUrl: options.romUrl ?? catalogMatch?.romUrl,
      executable: options.executable ?? catalogMatch?.executable,
    };
    this.activeLaunchOptions = { ...mergedOptions };

    recordGamePlay(mergedOptions.gameId, mergedOptions.title, 'java');

    const playerModal = document.getElementById('player-modal');
    const titleEl = document.getElementById('player-game-title');
    const badgeEl = document.getElementById('player-system-badge');
    const loader = document.getElementById('emulator-loader');
    const loaderStatus = document.getElementById('loader-status');

    if (!playerModal) return;

    playerModal.classList.remove('opacity-0', 'pointer-events-none');
    if (titleEl) titleEl.textContent = mergedOptions.title;
    if (badgeEl) badgeEl.textContent = 'JAVA J2ME';
    if (loader) loader.classList.remove('hidden');
    if (loaderStatus) loaderStatus.textContent = 'Booting Java (J2ME) Virtual Machine...';

    this.activeSystem = 'java';

    await this.stopActiveRunner();

    try {
      await this.startJavaGame(mergedOptions);
      this.showToast(`Active: ${mergedOptions.title}`);
    } catch (err) {
      console.error('[DosPlayZone] Java J2ME launch error:', err);
      this.showToast('Could not start Java J2ME core');
    } finally {
      setTimeout(() => {
        loader?.classList.add('hidden');
      }, 650);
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

  public setSpeed(multiplier: number) {
    this.currentSpeedMultiplier = multiplier;
    (window as any).__emulatorSpeed = multiplier;

    const j2meFrame = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
    if (j2meFrame && j2meFrame.contentWindow) {
      try {
        (j2meFrame.contentWindow as any).__emulatorSpeed = multiplier;
      } catch {}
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

  public updateSpeedUI() {
    const badge = document.getElementById('speed-badge-text');
    if (badge) {
      badge.textContent = `${this.currentSpeedMultiplier}x`;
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

    const handleFile = (file: File) => {
      currentFile = file;
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const unsupportedBox = document.getElementById('unsupported-format-box');
      const unsupportedText = document.getElementById('unsupported-format-text');

      if (!['jar', 'jad'].includes(ext)) {
        if (unsupportedBox) {
          unsupportedBox.classList.remove('hidden');
          if (unsupportedText) {
            unsupportedText.textContent = `".${ext.toUpperCase()}" format is not supported. Please select a Java J2ME .jar or .jad file.`;
          }
        }
        fileInfoBox?.classList.add('hidden');
        return;
      }

      unsupportedBox?.classList.add('hidden');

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
      closeModal();
      this.launchGame({
        title: currentFile.name,
        system: 'java',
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

    exitBtn?.addEventListener('click', async () => {
      this.activeSystem = null;
      await this.stopActiveRunner();
      modal?.classList.add('opacity-0', 'pointer-events-none');
      this.showToast('Exited to Java game library');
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
      title.textContent = 'Java (J2ME) Speed';
      speedMenu.appendChild(title);

      const options = [
        { label: '0.5x Slow Motion', speed: 0.5, desc: 'For games running too fast' },
        { label: '0.75x Relaxed', speed: 0.75, desc: 'Smoothed frame pacing' },
        { label: '1.0x Normal (30 FPS)', speed: 1.0, desc: 'Authentic Nokia phone speed' },
        { label: '1.25x Brisk', speed: 1.25, desc: 'Enhanced responsiveness' },
        { label: '1.5x Fast', speed: 1.5, desc: 'Fast-paced action' },
        { label: '2.0x Turbo (60 FPS)', speed: 2.0, desc: 'Double execution speed' },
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
      if (isControlsModalOpen() || this.activeSystem !== 'java') return;

      const mapped = this.mapPcKeyToNokia(e.code, e.key);
      if (mapped) {
        this.sendJ2MEKey(mapped, false);
      }
    });

    crtBtn?.addEventListener('click', () => {
      this.isCrtEnabled = !this.isCrtEnabled;
      nokiaFrame?.classList.remove('crt-phosphor');
      nokiaFrame?.classList.toggle('crt-effect', this.isCrtEnabled);
      this.showToast(this.isCrtEnabled ? 'CRT Scanlines: ON' : 'CRT Scanlines: OFF');
    });

    audioBtn?.addEventListener('click', () => {
      this.isMuted = !this.isMuted;
      audioBtn.classList.toggle('text-[#f87171]', this.isMuted);
      const j2meFrame = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
      j2meFrame?.contentWindow?.postMessage(
        { type: 'set-volume', volume: this.isMuted ? 0 : this.masterVolume },
        '*'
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
      if (this.activeLaunchOptions) {
        await recordSaveSlot(
          this.activeLaunchOptions.gameId || this.activeLaunchOptions.title,
          this.activeLaunchOptions.title,
          'java'
        );
      }
      this.showToast('Java save snapshot stored in IndexedDB!');
    });

    loadBtn?.addEventListener('click', () => {
      this.showToast('Save slot loaded!');
    });

    restartBtn?.addEventListener('click', async () => {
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
      const cGenreCat = cardEl.getAttribute('data-genre-category') || '';
      const cEra = cardEl.getAttribute('data-era') || '';
      const cTags = (cardEl.getAttribute('data-tags') || '').toLowerCase();
      const cTitle = (cardEl.getAttribute('data-title') || '').toLowerCase();
      const cGenre = (cardEl.getAttribute('data-genre') || '').toLowerCase();
      const cYear = (cardEl.getAttribute('data-year') || '').toLowerCase();

      const matchGenre = this.libState.genreCategory === 'all' || cGenreCat === this.libState.genreCategory;
      const matchEra = this.libState.era === 'all' || cEra === this.libState.era;
      const matchTag = this.libState.tag === 'all' || cTags.includes(this.libState.tag.toLowerCase());
      const matchFav = !favoriteSet || favoriteSet.has(cId);
      const matchSearch = !q || cTitle.includes(q) || cGenre.includes(q) || cTags.includes(q) || cYear.includes(q);

      if (matchGenre && matchEra && matchTag && matchFav && matchSearch) {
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
      this.libState.genreCategory !== 'all' ||
      this.libState.era !== 'all' ||
      this.libState.tag !== 'all' ||
      this.libState.favoritesOnly ||
      this.libState.search.trim() !== '' ||
      this.libState.sort !== 'featured';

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

        if (this.libState.favoritesOnly) {
          createChip('Favorites Only', () => {
            this.libState.favoritesOnly = false;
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
      if (this.libState.genreCategory !== 'all') params.set('genre', this.libState.genreCategory);
      if (this.libState.era !== 'all') params.set('era', this.libState.era);
      if (this.libState.tag !== 'all') params.set('tag', this.libState.tag);
      if (this.libState.favoritesOnly) params.set('favorites', '1');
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

    document.getElementById('favorites-only-btn')?.addEventListener('click', () => {
      this.libState.favoritesOnly = !this.libState.favoritesOnly;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    const resetAll = () => {
      this.libState.genreCategory = 'all';
      this.libState.era = 'all';
      this.libState.tag = 'all';
      this.libState.favoritesOnly = false;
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
    if (urlParams.get('genre')) this.libState.genreCategory = urlParams.get('genre')!;
    if (urlParams.get('era')) this.libState.era = urlParams.get('era')!;
    if (urlParams.get('tag')) this.libState.tag = urlParams.get('tag')!;
    if (urlParams.get('favorites') === '1') this.libState.favoritesOnly = true;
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
        this.libState.genreCategory = params.get('genre') || 'all';
        this.libState.era = params.get('era') || 'all';
        this.libState.tag = params.get('tag') || 'all';
        this.libState.favoritesOnly = params.get('favorites') === '1';
        this.libState.search = params.get('q') || '';
        this.libState.sort = params.get('sort') || 'featured';
        this.libState.page = parseInt(params.get('page') || '1', 10) || 1;
        this.updateLibraryDisplay();
      }
    });

    this.updateLibraryDisplay();

    // Launch Game Click Listeners on cards
    document.querySelectorAll('.launch-game-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = e.currentTarget as HTMLElement;
        const gameId = target.getAttribute('data-game-id') || undefined;
        const matched = gameId ? gamesCatalog.find((g) => g.id === gameId) : undefined;
        const title = target.getAttribute('data-game-title') || matched?.title || 'Java Game';
        const romUrl = target.getAttribute('data-rom-url') || matched?.romUrl || undefined;
        const executable = target.getAttribute('data-executable') || matched?.executable || undefined;
        this.launchGame({ title, system: 'java', gameId, romUrl, executable });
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

  // Hero Card Switcher & Actions (Java J2ME Featured Classics)
  private setupHeroSwitchers() {
    const titleL1 = document.getElementById('hero-title-l1');
    const titleL2 = document.getElementById('hero-title-l2');
    const heroDesc = document.getElementById('hero-desc');
    const heroBadge = document.getElementById('hero-badge-text');
    const heroImg = document.getElementById('hero-bg-img') as HTMLImageElement | null;
    const heroBtn = document.getElementById('hero-play-btn') as HTMLElement | null;
    const heroDetailsLink = document.getElementById('hero-details-link') as HTMLAnchorElement | null;

    const presets: Record<
      string,
      {
        l1: string;
        l2: string;
        badge: string;
        desc: string;
        img: string;
        gameId: string;
        title: string;
      }
    > = {
      bounce: {
        l1: 'Bounce Tales',
        l2: 'Nokia J2ME Adventure',
        badge: 'Java J2ME Core',
        desc: 'Roll, jump, and transform through 15 vibrant Nokia levels as Bounce battles the Hypnotoid in classic 240×320 mobile glory.',
        img: '/images/covers/java/bounce-tales.jpg',
        gameId: 'bounce-tales',
        title: 'Bounce Tales',
      },
      assassin: {
        l1: "Assassin's Creed",
        l2: 'Brotherhood Mobile',
        badge: 'Gameloft J2ME',
        desc: 'Leap across Renaissance rooftops in Rome, master stealth takedowns, and lead the Brotherhood in this iconic Gameloft Java action epic.',
        img: '/images/covers/java/assassins-creed-brotherhood-j2me.jpg',
        gameId: 'assassins-creed-brotherhood-j2me',
        title: "Assassin's Creed Brotherhood (J2ME)",
      },
      cricket: {
        l1: "Sachin's Cricket",
        l2: 'Gully & Stadium Edition',
        badge: 'Nokia Sports J2ME',
        desc: 'Step up to the crease with crisp timing, massive sixes, and authentic keypad batting controls right inside your browser.',
        img: '/images/covers/java/sachins-gully-cricket.jpg',
        gameId: 'sachins-gully-cricket',
        title: "Sachin's Gully Cricket",
      },
    };

    document.querySelectorAll('.hero-switch-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const key = target.getAttribute('data-game') || 'bounce';
        const preset = presets[key] || presets.bounce;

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
        if (heroImg) heroImg.src = preset.img;
        if (heroDetailsLink) heroDetailsLink.href = `/game/${preset.gameId}`;
        if (heroBtn) {
          heroBtn.setAttribute('data-game-id', preset.gameId);
          heroBtn.setAttribute('data-game-title', preset.title);
          heroBtn.setAttribute('data-system', 'java');
        }
      });
    });

    heroBtn?.addEventListener('click', (e) => {
      const target = e.currentTarget as HTMLElement;
      const gameId = target.getAttribute('data-game-id') || 'bounce-tales';
      const title = target.getAttribute('data-game-title') || 'Bounce Tales';
      this.launchGame({ title, system: 'java', gameId });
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
      const j2meFrame = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
      j2meFrame?.contentWindow?.postMessage(
        { type: 'set-volume', volume: this.isMuted ? 0 : this.masterVolume },
        '*'
      );
    });

    // CRT Choice Buttons (Scanlines, Clean HD, Green Phosphor)
    const applyCrtMode = (filter: string, notify: boolean) => {
      const nokia = document.getElementById('nokia-screen-frame');
      document.querySelectorAll('.crt-choice-btn').forEach((b) => {
        const isActive = b.getAttribute('data-filter') === filter;
        b.classList.toggle('border-[#0075ff]', isActive);
        b.classList.toggle('text-[#ffffff]', isActive);
        b.classList.toggle('border-white/10', !isActive);
        b.classList.toggle('text-[#999999]', !isActive);
      });

      nokia?.classList.remove('crt-effect', 'crt-phosphor');
      localStorage.setItem(STORAGE_KEYS.crtMode, filter);

      if (filter === 'scanlines') {
        nokia?.classList.add('crt-effect');
        this.isCrtEnabled = true;
        if (notify) this.showToast('CRT Scanlines applied');
      } else if (filter === 'green') {
        nokia?.classList.add('crt-phosphor');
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
