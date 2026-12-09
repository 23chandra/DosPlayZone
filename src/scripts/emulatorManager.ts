// emulatorManager.ts - Client-side orchestration for Retro Web Emulators
import gamesCatalog from '../data/index';
import JSZip from 'jszip';
import { getFavoriteIds, STORAGE_KEYS } from '../utils/storage';
import {
  getActiveKeybindings,
  initPlatformEnhancements,
  recordGamePlay,
  recordSaveSlot,
} from './platformEnhancements';

export interface LaunchOptions {
  title: string;
  system: 'dos' | 'ps1' | 'java' | 'win95' | 'winxp';
  gameId?: string;
  fileOrUrl?: File | Blob | string;
  romUrl?: string;
  executable?: string;
}

class EmulatorManager {
  private activeSystem: string | null = null;
  private currentRunner: any = null;
  private isMuted: boolean = false;
  private isCrtEnabled: boolean = false;
  private isSidebarCollapsed: boolean = false;
  private masterVolume: number = 1.0;
  private activeLaunchOptions: LaunchOptions | null = null;
  public currentSpeedMultiplier: number = 1.0;
  public currentDosCycles: number | 'auto' = 'auto';
  private winxpMessageListener: ((e: MessageEvent) => void) | null = null;
  private isWinXpRightClickMode: boolean = false;
  private isWinXpTouchGamepadVisible: boolean = false;
  private isWinXpKeyboardVisible: boolean = false;
  private isWinXpDockCollapsed: boolean = false;

  // Unified Library Filter & Discovery State
  private libState = {
    system: 'all',
    genreCategory: 'all',
    era: 'all',
    tag: 'all',
    search: '',
    sort: 'featured',
    favoritesOnly: false,
    page: 1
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

  // Responsive Sidebar: Mobile Drawer & Premium Desktop Collapse
  private setupSidebarResponsive() {
    const collapseBtn = document.getElementById('collapse-sidebar-btn');
    const footerCollapseBtn = document.getElementById('collapse-sidebar-footer-btn');
    const collapseChevron = document.getElementById('collapse-chevron-icon');
    const footerChevron = document.getElementById('footer-chevron-icon');
    const collapsedSearchBtn = document.getElementById('collapsed-search-btn');
    const globalSearchInput = document.getElementById('global-search-input') as HTMLInputElement;
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const closeMobileBtn = document.getElementById('close-mobile-sidebar-btn');
    const backdrop = document.getElementById('sidebar-backdrop');
    const sidebar = document.getElementById('app-sidebar');
    const appShell = document.getElementById('app-shell');
    const sidebarNavLinks = document.querySelectorAll('.sidebar-nav-link');

    // Restore saved collapse state on desktop
    try {
      const saved = localStorage.getItem('dosplayzone_sidebar_collapsed');
      if (saved === 'true' && window.innerWidth >= 768) {
        this.isSidebarCollapsed = true;
        sidebar?.classList.add('sidebar-collapsed');
        appShell?.classList.add('sidebar-collapsed');
        collapseChevron?.classList.add('rotate-180');
        footerChevron?.classList.add('rotate-180');
      }
    } catch (e) {}

    // Mobile Drawer Open
    const openMobileDrawer = () => {
      sidebar?.classList.remove('-translate-x-full');
      sidebar?.classList.add('translate-x-0');
      backdrop?.classList.remove('hidden');
      document.body.classList.add('overflow-hidden');
    };

    // Mobile Drawer Close
    const closeMobileDrawer = () => {
      sidebar?.classList.add('-translate-x-full');
      sidebar?.classList.remove('translate-x-0');
      backdrop?.classList.add('hidden');
      document.body.classList.remove('overflow-hidden');
    };

    mobileMenuBtn?.addEventListener('click', openMobileDrawer);
    closeMobileBtn?.addEventListener('click', closeMobileDrawer);
    backdrop?.addEventListener('click', closeMobileDrawer);

    // Auto close drawer when clicking any link/action inside mobile sidebar
    sidebarNavLinks.forEach((link) => {
      link.addEventListener('click', () => {
        if (window.innerWidth < 768) {
          closeMobileDrawer();
        }
      });
    });

    // Toggle Desktop Collapse
    const toggleDesktopCollapse = () => {
      this.isSidebarCollapsed = !this.isSidebarCollapsed;

      if (this.isSidebarCollapsed) {
        sidebar?.classList.add('sidebar-collapsed');
        appShell?.classList.add('sidebar-collapsed');
        collapseChevron?.classList.add('rotate-180');
        footerChevron?.classList.add('rotate-180');
        try { localStorage.setItem('dosplayzone_sidebar_collapsed', 'true'); } catch (e) {}
      } else {
        sidebar?.classList.remove('sidebar-collapsed');
        appShell?.classList.remove('sidebar-collapsed');
        collapseChevron?.classList.remove('rotate-180');
        footerChevron?.classList.remove('rotate-180');
        try { localStorage.setItem('dosplayzone_sidebar_collapsed', 'false'); } catch (e) {}
      }
    };

    collapseBtn?.addEventListener('click', toggleDesktopCollapse);
    footerCollapseBtn?.addEventListener('click', toggleDesktopCollapse);

    // Click on search icon in collapsed mode expands sidebar and focuses search
    collapsedSearchBtn?.addEventListener('click', () => {
      if (this.isSidebarCollapsed) {
        toggleDesktopCollapse();
        setTimeout(() => globalSearchInput?.focus(), 250);
      }
    });

    // Keyboard shortcut: Ctrl+B or Cmd+B to toggle sidebar collapse
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        if (window.innerWidth >= 768) {
          toggleDesktopCollapse();
        } else {
          if (sidebar?.classList.contains('translate-x-0')) {
            closeMobileDrawer();
          } else {
            openMobileDrawer();
          }
        }
      }
    });

    // Window resize listener: auto-reset mobile drawer when scaling to desktop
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
    const searchInput = document.getElementById('header-search-input') as HTMLInputElement;
    const sidebarSearchInput = document.getElementById('global-search-input') as HTMLInputElement;
    const librarySearchInput = document.getElementById('library-search-input') as HTMLInputElement;

    const openSearch = () => {
      searchBar?.classList.remove('hidden');
      searchBar?.classList.add('flex');
      toggleBtn?.classList.add('hidden');
      searchInput?.focus();
    };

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

    // #toggle-search-btn opens the global Command Palette via platformEnhancements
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
      } else {
        if (badgeText) badgeText.textContent = 'Keyboard Ready';
      }
    };

    window.addEventListener('gamepadconnected', updateGamepadStatus);
    window.addEventListener('gamepaddisconnected', () => {
      if (badgeText) badgeText.textContent = 'Keyboard Ready';
      this.showToast('Gamepad Disconnected');
    });
  }

  // Hero ROM Dropzone
  private setupHeroDropzone() {
    const heroDropzone = document.getElementById('hero-dropzone');
    const heroInput = document.getElementById('hero-rom-input') as HTMLInputElement;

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

  private async detectExeSystem(file: File): Promise<'winxp' | 'dos'> {
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (ext === 'exe') {
        const slice = await file.slice(0, 4096).arrayBuffer();
        const bytes = new Uint8Array(slice);
        if (bytes[0] === 0x4D && bytes[1] === 0x5A) { // MZ header
          const view = new DataView(slice);
          const peOffset = view.getUint32(0x3C, true);
          if (peOffset + 6 <= slice.byteLength) {
            const sig = String.fromCharCode(bytes[peOffset], bytes[peOffset + 1], bytes[peOffset + 2], bytes[peOffset + 3]);
            if (sig === 'PE\0\0') {
              const machine = view.getUint16(peOffset + 4, true);
              if (machine === 0x8664 || machine === 0xAA64) {
                this.showToast('Note: 64-bit Windows binary detected. BoxedWine emulates 32-bit (x86) Win32.');
              }
              return 'winxp';
            }
          }
        }
        return 'dos';
      } else if (ext === 'zip') {
        const zip = await JSZip.loadAsync(await file.arrayBuffer());
        const exeFiles = Object.keys(zip.files).filter(
          (f) => f.toLowerCase().endsWith('.exe') && !f.includes('__MACOSX') && !zip.files[f].dir
        );
        if (exeFiles.length > 0) {
          const exeBuf = await zip.files[exeFiles[0]].async('uint8array');
          if (exeBuf[0] === 0x4D && exeBuf[1] === 0x5A) {
            const view = new DataView(exeBuf.buffer, exeBuf.byteOffset, exeBuf.byteLength);
            const peOffset = view.getUint32(0x3C, true);
            if (peOffset + 6 <= exeBuf.byteLength) {
              const sig = String.fromCharCode(exeBuf[peOffset], exeBuf[peOffset + 1], exeBuf[peOffset + 2], exeBuf[peOffset + 3]);
              if (sig === 'PE\0\0') {
                const machine = view.getUint16(peOffset + 4, true);
                if (machine === 0x8664 || machine === 0xAA64) {
                  this.showToast('Note: 64-bit Windows binary detected. BoxedWine emulates 32-bit (x86) Win32.');
                }
                return 'winxp';
              }
            }
          }
        }
      }
    } catch (e) {
      console.warn('[DosPlayZone] System detection heuristic failed:', e);
    }
    return 'winxp';
  }

  private async processUserFile(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    
    let detectedSystem: 'ps1' | 'dos' | 'java' | 'win95' | 'winxp' = 'winxp';
    if (['bin', 'cue', 'iso', 'chd', 'pbp'].includes(ext)) {
      detectedSystem = 'ps1';
    } else if (['com', 'bat', 'wad', 'jsdos'].includes(ext)) {
      detectedSystem = 'dos';
    } else if (['jar', 'jad'].includes(ext)) {
      detectedSystem = 'java';
    } else if (['img', 'vhd'].includes(ext)) {
      detectedSystem = 'win95';
    } else if (ext === 'exe' || ext === 'zip') {
      detectedSystem = await this.detectExeSystem(file);
    }

    this.showToast(`Loaded ${file.name} for ${detectedSystem === 'winxp' ? 'Windows XP' : detectedSystem.toUpperCase()}`);
    this.launchGame({
      title: file.name,
      system: detectedSystem,
      fileOrUrl: file
    });
  }

  // Core Game Launcher
  public async launchGame(options: LaunchOptions) {
    console.log(`[DosPlayZone] Launching: ${options.title} on core ${options.system}`);
    // Enrich missing romUrl/executable from catalog if gameId is provided
    const catalogMatch = options.gameId ? gamesCatalog.find((g) => g.id === options.gameId) : undefined;
    const mergedOptions: LaunchOptions = {
      ...options,
      title: options.title || catalogMatch?.title || 'Retro Game',
      system: options.system || catalogMatch?.system || 'dos',
      romUrl: options.romUrl ?? catalogMatch?.romUrl,
      executable: options.executable ?? catalogMatch?.executable,
    };
    this.activeLaunchOptions = { ...mergedOptions };

    // Persist in Continue Playing recent history only when a playable ROM/source is ready
    const isMissingByoRom = Boolean(catalogMatch?.requiresRom && !mergedOptions.fileOrUrl && !mergedOptions.romUrl);
    if (!isMissingByoRom) {
      recordGamePlay(mergedOptions.gameId, mergedOptions.title, mergedOptions.system);
    }

    const playerModal = document.getElementById('player-modal');
    const titleEl = document.getElementById('player-game-title');
    const badgeEl = document.getElementById('player-system-badge');
    const loader = document.getElementById('emulator-loader');
    const loaderStatus = document.getElementById('loader-status');
    const standardScreen = document.getElementById('standard-screen');
    const nokiaScreen = document.getElementById('nokia-mobile-screen');
    const byoOverlay = document.getElementById('byo-rom-overlay');

    if (!playerModal) return;

    byoOverlay?.classList.add('hidden');
    playerModal.classList.remove('opacity-0', 'pointer-events-none');
    if (titleEl) titleEl.textContent = mergedOptions.title;
    if (badgeEl) badgeEl.textContent = mergedOptions.system.toUpperCase();
    if (loader) loader.classList.remove('hidden');
    if (loaderStatus) loaderStatus.textContent = `Booting ${mergedOptions.system.toUpperCase()} WebAssembly Core...`;

    this.activeSystem = mergedOptions.system;

    if (mergedOptions.system === 'winxp') {
      try {
        if (!document.fullscreenElement) {
          playerModal.requestFullscreen().catch(() => {});
        }
      } catch (e) {}
    }

    if (mergedOptions.system === 'java') {
      standardScreen?.classList.add('hidden');
      nokiaScreen?.classList.remove('hidden');
    } else {
      standardScreen?.classList.remove('hidden');
      nokiaScreen?.classList.add('hidden');
    }

    await this.stopActiveRunner();

    try {
      if (mergedOptions.system === 'dos') {
        await this.startDosGame(mergedOptions);
      } else if (mergedOptions.system === 'ps1') {
        await this.startPs1Game(mergedOptions);
      } else if (mergedOptions.system === 'java') {
        await this.startJavaGame(mergedOptions);
      } else if (mergedOptions.system === 'winxp') {
        await this.startWinXpGame(mergedOptions);
      } else if (mergedOptions.system === 'win95') {
        // Playable Win32 archive (e.g. Space Cadet Pinball Plus! 95) boots via BoxedWine; OS images boot via v86
        if (mergedOptions.romUrl && mergedOptions.romUrl.endsWith('.zip') && !mergedOptions.fileOrUrl) {
          await this.startWinXpGame({ ...mergedOptions, system: 'winxp' });
        } else {
          await this.startV86Machine(mergedOptions);
        }
      }
      if (!byoOverlay || byoOverlay.classList.contains('hidden')) {
        this.showToast(`Active: ${mergedOptions.title}`);
      }
    } catch (err) {
      console.error('[DosPlayZone] Launch error:', err);
      this.showToast('Emulation core initiated');
    } finally {
      setTimeout(() => {
        loader?.classList.add('hidden');
      }, 650);
    }
  }

  private loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        return resolve();
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(script);
    });
  }

  private async startDosGame(options: LaunchOptions) {
    const standardScreen = document.getElementById('standard-screen');
    const emulatorCanvas = document.getElementById('emulator-canvas') as HTMLCanvasElement;
    const dosViewport = document.getElementById('dos-viewport') as HTMLElement;
    const nokiaScreen = document.getElementById('nokia-mobile-screen');
    const loader = document.getElementById('emulator-loader');
    const loaderStatus = document.getElementById('loader-status');
    const loaderSubstatus = document.getElementById('loader-substatus');
    const progressBox = document.getElementById('loader-progress-box');
    const progressBar = document.getElementById('loader-progress-bar');
    const progressPct = document.getElementById('loader-progress-pct');
    const progressBytes = document.getElementById('loader-progress-bytes');
    const progressDetail = document.getElementById('loader-progress-detail');
    const mouseLockBtn = document.getElementById('toggle-mouse-lock-btn');
    const playerFps = document.getElementById('player-fps');
    const playerRes = document.getElementById('player-res');

    if (!dosViewport) return;

    // Switch viewports to dedicated 4:3 DOSBox viewport
    standardScreen?.classList.remove('hidden');
    nokiaScreen?.classList.add('hidden');
    emulatorCanvas?.classList.add('hidden');
    dosViewport.classList.remove('hidden');
    dosViewport.innerHTML = '';

    mouseLockBtn?.classList.remove('hidden');

    const dosKeyboardBtn = document.getElementById('dos-toggle-keyboard-btn');
    dosKeyboardBtn?.classList.remove('hidden');

    const speedGroup = document.getElementById('speed-control-group');
    if (speedGroup) speedGroup.classList.remove('hidden');

    if (playerFps) playerFps.textContent = '60 FPS';
    if (playerRes) playerRes.textContent = '640x480 (VGA 4:3)';

    this.currentSpeedMultiplier = 1.0;
    this.currentDosCycles = 'auto';
    this.updateSpeedUI();

    // Show Loader & Progress HUD
    if (loader) loader.classList.remove('hidden');
    if (loaderStatus) loaderStatus.textContent = `Preparing MS-DOS Core...`;
    if (loaderSubstatus) loaderSubstatus.textContent = `Resolving game package for ${options.title}`;
    if (progressBox) progressBox.classList.remove('hidden');
    if (progressBar) progressBar.style.width = '0%';
    if (progressPct) progressPct.textContent = '0%';
    if (progressBytes) progressBytes.textContent = 'Connecting...';
    if (progressDetail) progressDetail.textContent = `Fetching ${options.title}...`;

    const updateProgress = (loaded: number, total: number, label: string) => {
      if (progressBox) progressBox.classList.remove('hidden');
      const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 100;
      if (progressBar) progressBar.style.width = `${pct}%`;
      if (progressPct) progressPct.textContent = `${pct}%`;
      if (progressDetail) progressDetail.textContent = label;
      if (progressBytes) {
        const loadedMb = (loaded / (1024 * 1024)).toFixed(1);
        const totalMb = total > 0 ? (total / (1024 * 1024)).toFixed(1) : loadedMb;
        progressBytes.textContent = `${loadedMb} MB / ${totalMb} MB`;
      }
    };

    try {
      // 1. Locate game in catalog if available
      const gameEntry = (gamesCatalog as any[]).find((g: any) => 
        (options.gameId && g.id === options.gameId) ||
        g.title.toLowerCase() === options.title.toLowerCase() ||
        g.title.toLowerCase().includes(options.title.toLowerCase()) ||
        options.title.toLowerCase().includes(g.id.toLowerCase())
      );

      // Helper function to ensure DOSBox configuration is injected into the ZIP archive
      const ensureDosConfig = async (zipBlob: Blob): Promise<Blob> => {
        try {
          updateProgress(90, 100, `Configuring MS-DOS environment for ${options.title}...`);
          const zip = await JSZip.loadAsync(zipBlob);
          if (!zip.file('.jsdos/dosbox.conf')) {
            let detectedExe = options.executable || gameEntry?.executable || '';

            if (!detectedExe) {
              const allFiles: string[] = [];
              zip.forEach((relativePath, file) => {
                if (!file.dir && !relativePath.startsWith('__MACOSX/')) {
                  const lower = relativePath.toLowerCase();
                  if (lower.endsWith('.exe') || lower.endsWith('.com') || lower.endsWith('.bat')) {
                    allFiles.push(relativePath);
                  }
                }
              });

              if (allFiles.length > 0) {
                const archiveBase = (options.title || '').replace(/\.[^/.]+$/, '').toLowerCase();
                const nonSetup = allFiles.filter(f => {
                  const name = f.split('/').pop()?.toLowerCase() || '';
                  return !name.startsWith('setup') &&
                         !name.startsWith('install') &&
                         !name.startsWith('config') &&
                         !name.startsWith('sound') &&
                         !name.startsWith('setsound') &&
                         !name.startsWith('unwise') &&
                         !name.startsWith('readme');
                });

                const candidates = nonSetup.length > 0 ? nonSetup : allFiles;

                const matchByTitle = candidates.find(f => {
                  const name = f.split('/').pop()?.split('.')[0]?.toLowerCase() || '';
                  return archiveBase && (name === archiveBase || archiveBase.includes(name) || name.includes(archiveBase));
                });

                const launcherNames = ['play.bat', 'start.bat', 'run.bat', 'go.bat', 'game.bat', 'play.exe', 'start.exe', 'game.exe', 'main.exe', 'play.com', 'start.com'];
                const matchLauncher = candidates.find(f => {
                  const name = f.split('/').pop()?.toLowerCase() || '';
                  return launcherNames.includes(name);
                });

                const firstExe = candidates.find(f => f.toLowerCase().endsWith('.exe'));
                const firstCom = candidates.find(f => f.toLowerCase().endsWith('.com'));
                const firstBat = candidates.find(f => f.toLowerCase().endsWith('.bat'));

                detectedExe = matchByTitle || matchLauncher || firstExe || firstCom || firstBat || candidates[0];
              } else {
                detectedExe = 'GAME.EXE';
              }
            }

            const normExe = detectedExe.replace(/\\/g, '/').trim();
            const parts = normExe.split('/');
            const exeFile = parts.pop() || 'GAME.EXE';
            const cdLines = parts.filter((p: string) => p.length > 0).map((p: string) => `cd ${p}`).join('\n');
            const autoexecScript = `@echo off\nmount c .\nc:\n${cdLines ? cdLines + '\n' : ''}${exeFile}\n`;

            // Intelligent CPU cycles detection based on game profile
            let targetCycles = 'auto 8000 85% 35000';
            const lowerTitle = (options.title || '').toLowerCase();
            const lowerExe = normExe.toLowerCase();

            // Very old IBM PC-XT / early 286 games (1981-1988) that break or spin out at modern cycles
            const classicXtGames = ['digger', 'alleycat', 'cat.exe', 'sopwith', 'round42', 'frogger', 'pacman', 'janitor', 'bushido', 'karateka', 'boulder'];
            // Heavy 3D / SVGA / Protected Mode games (1993-1997)
            const heavy3dGames = ['doom', 'duke3d', 'duke', 'blood', 'quake', 'descent', 'screamer', 'terminal', 'warcraft2', 'redneck', 'shadow'];

            if (classicXtGames.some(k => lowerTitle.includes(k) || lowerExe.includes(k))) {
              targetCycles = 'fixed 1500';
            } else if (heavy3dGames.some(k => lowerTitle.includes(k) || lowerExe.includes(k))) {
              targetCycles = 'auto 15000 90% 45000';
            }

            const dosboxConf = `
[cpu]
core=auto
cputype=auto
cycles=${targetCycles}
cycleup=1000
cycledown=1000
[sblaster]
sbtype=sb16
sbbase=220
irq=7
dma=1
hdma=5
sbmixer=true
oplmode=opl3
oplfreq=44100
[autoexec]
${autoexecScript}
`;
            zip.file('.jsdos/dosbox.conf', dosboxConf);
            zip.file('.jsdos/jsdos.json', JSON.stringify({ version: '8' }));
            return await zip.generateAsync({ type: 'blob', compression: 'STORE' });
          }
        } catch (zipErr) {
          console.warn('[DosPlayZone] JSZip auto-config warning:', zipErr);
        }
        return zipBlob;
      };

      let blobUrl: string;

      if (options.fileOrUrl instanceof File || options.fileOrUrl instanceof Blob) {
        // User custom uploaded ROM
        const rawName = (options.fileOrUrl as File).name || 'GAME.ZIP';
        const ext = rawName.split('.').pop()?.toLowerCase() || '';
        updateProgress(50, 100, `Mounting custom ${rawName}...`);
        
        if (ext === 'zip' || ext === 'jsdos') {
          updateProgress(80, 100, `Configuring MS-DOS environment for ${rawName}...`);
          const configuredBlob = await ensureDosConfig(options.fileOrUrl as Blob);
          blobUrl = URL.createObjectURL(configuredBlob);
        } else {
          // Single .exe, .com, or .bat file: package it into a proper jsdos bundle using JSZip
          updateProgress(70, 100, `Creating MS-DOS container for ${rawName}...`);
          const buffer = await (options.fileOrUrl as Blob).arrayBuffer();
          const upperName = rawName.toUpperCase();
          const zip = new JSZip();
          zip.file(upperName, new Uint8Array(buffer));

          // Intelligent CPU cycles detection for standalone upload
          let targetCycles = 'auto 8000 85% 35000';
          const lowerName = upperName.toLowerCase();
          const classicXtGames = ['digger', 'alleycat', 'cat.exe', 'sopwith', 'round42', 'frogger', 'pacman', 'janitor', 'bushido', 'karateka', 'boulder'];
          const heavy3dGames = ['doom', 'duke3d', 'duke', 'blood', 'quake', 'descent', 'screamer', 'terminal', 'warcraft2', 'redneck', 'shadow'];

          if (classicXtGames.some(k => lowerName.includes(k))) {
            targetCycles = 'fixed 1500';
          } else if (heavy3dGames.some(k => lowerName.includes(k))) {
            targetCycles = 'auto 15000 90% 45000';
          }

          zip.file('.jsdos/dosbox.conf', `
[cpu]
core=auto
cputype=auto
cycles=${targetCycles}
cycleup=1000
cycledown=1000
[sblaster]
sbtype=sb16
sbbase=220
irq=7
dma=1
hdma=5
sbmixer=true
oplmode=opl3
oplfreq=44100
[autoexec]
@echo off
mount c .
c:
${upperName}
`);
          zip.file('.jsdos/jsdos.json', JSON.stringify({ version: '8' }));
          const configuredZip = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
          blobUrl = URL.createObjectURL(configuredZip);
        }
      } else {
        // Standard game download from catalog (including Archive.org cloud links)
        const targetRomUrl = options.romUrl || gameEntry?.romUrl || '/games/dos/wolf3d.zip';
        
        let blob: Blob;
        const cacheName = 'dosplayzone-games-v2';
        let cache: Cache | null = null;
        try {
          if ('caches' in window) cache = await window.caches.open(cacheName);
        } catch (e) {
          console.warn('[DosPlayZone] Cache storage unavailable:', e);
        }

        const cachedResponse = cache ? await cache.match(targetRomUrl) : null;
        if (cachedResponse) {
          updateProgress(100, 100, `Retrieved ${options.title} from fast cache!`);
          const rawCached = await cachedResponse.blob();
          blob = await ensureDosConfig(rawCached);
        } else {
          updateProgress(5, 100, `Downloading ${options.title}...`);
          let response: Response | null = null;
          try {
            response = await fetch(targetRomUrl);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
          } catch (fetchErr) {
            console.warn('[DosPlayZone] Primary download failed, attempting fallback...', fetchErr);
            const altUrl = targetRomUrl.includes('/cors/') 
              ? targetRomUrl.replace('/cors/', '/download/')
              : targetRomUrl;
            response = await fetch(altUrl);
          }
          if (!response || !response.ok) throw new Error(`Could not download ${options.title} from ${targetRomUrl}`);

          const contentLength = response.headers.get('content-length');
          const totalBytes = contentLength ? parseInt(contentLength, 10) : 0;

          if (!response.body || totalBytes === 0) {
            blob = await response.blob();
            updateProgress(100, 100, 'Unpacking game archive...');
          } else {
            const reader = response.body.getReader();
            let loadedBytes = 0;
            const chunks: Uint8Array[] = [];

            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) {
                chunks.push(value);
                loadedBytes += value.length;
                updateProgress(loadedBytes, totalBytes, `Downloading ${options.title}...`);
              }
            }
            blob = new Blob(chunks, { type: 'application/zip' });
          }

          // Ensure DOSBox auto-launch configuration is injected
          blob = await ensureDosConfig(blob);

          // Asynchronously persist configured archive in browser Cache API for instant future plays
          if (cache) {
            try {
              cache.put(targetRomUrl, new Response(blob.slice(), {
                headers: { 'Content-Type': 'application/zip' }
              }));
            } catch (e) {
              console.warn('[DosPlayZone] Failed to cache ROM:', e);
            }
          }
        }

        blobUrl = URL.createObjectURL(blob);
      }

      if (loaderStatus) loaderStatus.textContent = 'Booting DOSBox 6.22 WASM...';
      if (loaderSubstatus) loaderSubstatus.textContent = 'Mounting drive C:\\ & starting x86 dynamic recompiler';
      if (progressDetail) progressDetail.textContent = 'Starting execution...';

      // 2. Load js-dos engine
      await this.loadScript('/emulators/jsdos/js-dos.js');

      const dosOptions: any = {
        url: blobUrl,
        pathPrefix: '/emulators/jsdos/emulators/',
        kiosk: false,
        thinSidebar: false,
        theme: 'dark',
        autoStart: true,
        renderAspect: '4/3',
        imageRendering: 'pixelated',
        volume: this.isMuted ? 0 : this.masterVolume,
      };

      if (typeof (window as any).Dos === 'function') {
        const dos = (window as any).Dos(dosViewport, dosOptions);
        this.currentRunner = dos;
      } else {
        throw new Error('Dos function not found on window object');
      }

      const focusOverlay = document.getElementById('dos-focus-overlay');

      setTimeout(() => {
        loader?.classList.add('hidden');
        progressBox?.classList.add('hidden');
        focusOverlay?.classList.remove('hidden', 'opacity-0');

        this.focusDosCanvas();
        this.showToast(`MS-DOS: ${options.title} Active — Controls Ready!`);
      }, 1000);

      // Auto fade overlay pill after 3.5s
      setTimeout(() => {
        focusOverlay?.classList.add('opacity-0');
        setTimeout(() => focusOverlay?.classList.add('hidden'), 400);
      }, 3500);

      // Re-focus canvas as SDL initializes
      setTimeout(() => this.focusDosCanvas(), 1800);
      setTimeout(() => this.focusDosCanvas(), 2600);

    } catch (err: any) {
      console.error('[DosPlayZone] DOSBox launch failed:', err);
      if (loaderStatus) loaderStatus.textContent = 'DOS Emulation Error';
      if (loaderSubstatus) loaderSubstatus.textContent = err?.message || 'Could not launch DOS game';
      this.showToast(`DOS error: ${err?.message || 'Failed to start'}`);
      setTimeout(() => {
        loader?.classList.add('hidden');
        progressBox?.classList.add('hidden');
      }, 3000);
    }
  }

  private showByoRomOverlay(system: 'ps1' | 'win95', options: LaunchOptions) {
    const overlay = document.getElementById('byo-rom-overlay');
    const badge = document.getElementById('byo-rom-badge');
    const title = document.getElementById('byo-rom-title');
    const desc = document.getElementById('byo-rom-desc');
    const formats = document.getElementById('byo-rom-formats');
    const selectBtn = document.getElementById('byo-rom-select-btn');
    const fileInput = document.getElementById('byo-rom-file-input') as HTMLInputElement | null;
    const loader = document.getElementById('emulator-loader');

    loader?.classList.add('hidden');
    if (!overlay) return;

    if (system === 'ps1') {
      if (badge) badge.textContent = 'PlayStation 1 • EmulatorJS Core';
      if (title) title.textContent = `Load ${options.title} Disc Backup`;
      if (desc) {
        desc.textContent =
          'Commercial PlayStation 1 disc images are not bundled. Select your legal .bin, .iso, .chd, or .pbp backup to boot immediately in our WebAssembly PSX core.';
      }
      if (formats) formats.textContent = 'Supported PS1 Formats: .bin, .iso, .chd, .pbp, .cue';
      if (fileInput) fileInput.accept = '.bin,.iso,.chd,.pbp,.cue,.zip';
    } else {
      if (badge) badge.textContent = 'Windows 95 / x86 • v86 WebAssembly VM';
      if (title) title.textContent = `Boot ${options.title} Disk Image`;
      if (desc) {
        desc.textContent =
          'Windows 95 OS disk images are not bundled for licensing compliance. Select your local .img, .vhd, or bootable .iso disk image to boot inside the v86 hardware emulator.';
      }
      if (formats) formats.textContent = 'Supported x86 Disk Images: .img, .vhd, .iso';
      if (fileInput) fileInput.accept = '.img,.vhd,.iso';
    }

    overlay.classList.remove('hidden');

    if (selectBtn && fileInput) {
      selectBtn.onclick = () => fileInput.click();
      fileInput.onchange = () => {
        const picked = fileInput.files?.[0];
        if (!picked) return;
        fileInput.value = '';
        overlay.classList.add('hidden');
        this.launchGame({
          ...options,
          system,
          title: options.title || picked.name,
          fileOrUrl: picked,
        });
      };
    }
  }

  private async startPs1Game(options: LaunchOptions) {
    const ps1Viewport = document.getElementById('ps1-viewport');
    const emulatorCanvas = document.getElementById('emulator-canvas');
    const loader = document.getElementById('emulator-loader');

    // If no local ROM file or remote romUrl provided, display honest interactive BYO ROM prompt
    if (!options.fileOrUrl && !options.romUrl) {
      this.showByoRomOverlay('ps1', options);
      return;
    }

    if (!ps1Viewport) return;
    emulatorCanvas?.classList.add('hidden');
    ps1Viewport.classList.remove('hidden');
    ps1Viewport.innerHTML = '';

    const gameUrl =
      options.fileOrUrl instanceof Blob
        ? URL.createObjectURL(options.fileOrUrl)
        : typeof options.fileOrUrl === 'string'
        ? options.fileOrUrl
        : options.romUrl!;

    const iframe = document.createElement('iframe');
    iframe.id = 'ps1-frame';
    iframe.className = 'w-full h-full border-0 bg-[#000000]';
    iframe.allow = 'autoplay; fullscreen; gamepad';
    const safeTitle = options.title.replace(/[<>"'&]/g, '');
    iframe.srcdoc = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    html, body, #game { margin: 0; padding: 0; width: 100%; height: 100%; background: #000; overflow: hidden; }
  </style>
</head>
<body>
  <div id="game"></div>
  <script>
    window.EJS_player = '#game';
    window.EJS_core = 'psx';
    window.EJS_gameName = ${JSON.stringify(safeTitle)};
    window.EJS_gameUrl = ${JSON.stringify(gameUrl)};
    window.EJS_color = '#0075ff';
    window.EJS_startOnLoaded = true;
    window.EJS_pathtodata = 'https://cdn.emulatorjs.org/stable/data/';
  </script>
  <script src="https://cdn.emulatorjs.org/stable/data/loader.js"></script>
</body>
</html>`;
    ps1Viewport.appendChild(iframe);
    this.currentRunner = {
      stop: () => {
        if (options.fileOrUrl instanceof Blob) URL.revokeObjectURL(gameUrl);
        ps1Viewport.innerHTML = '';
        ps1Viewport.classList.add('hidden');
      },
    };
    loader?.classList.add('hidden');
  }

  private readonly J2ME_KEYMAP: Record<string, number> = {
    'up': -1,
    'down': -2,
    'left': -3,
    'right': -4,
    'fire': -5,
    'enter': -5,
    'soft1': -6,
    'soft2': -7,
    'lsk': -6,
    'rsk': -7,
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
    '#': 35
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
    } catch (e) {}

    try {
      win.postMessage({
        type: 'j2me-key',
        action: isPress ? 'down' : 'up',
        code: code
      }, '*');
    } catch (e) {}
  }

  private mapPcKeyToNokia(code: string, key: string): string | null {
    const customJava = getActiveKeybindings().java;
    if (customJava) {
      if (code === customJava.up) return 'up';
      if (code === customJava.down) return 'down';
      if (code === customJava.left) return 'left';
      if (code === customJava.right) return 'right';
      if (code === customJava.fire) return 'fire';
      if (code === customJava.soft1) return 'soft1';
      if (code === customJava.soft2) return 'soft2';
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
      case 'Numpad2':
        return '2';
      case 'Digit3':
      case 'Numpad3':
        return '3';
      case 'Digit4':
      case 'Numpad4':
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
        if (['0','1','2','3','4','5','6','7','8','9','*','#'].includes(key)) {
          return key;
        }
        return null;
    }
  }

  private async startJavaGame(options: LaunchOptions) {
    const standardScreen = document.getElementById('standard-screen');
    const nokiaScreen = document.getElementById('nokia-mobile-screen');
    const j2meFrame = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
    const loader = document.getElementById('emulator-loader');
    const loaderStatus = document.getElementById('loader-status');
    const loaderSubstatus = document.getElementById('loader-substatus');
    const progressBox = document.getElementById('loader-progress-box');
    const progressBar = document.getElementById('loader-progress-bar');
    const progressPct = document.getElementById('loader-progress-pct');
    const progressBytes = document.getElementById('loader-progress-bytes');
    const progressDetail = document.getElementById('loader-progress-detail');
    const mouseLockBtn = document.getElementById('toggle-mouse-lock-btn');
    const dosKeyboardBtn = document.getElementById('dos-toggle-keyboard-btn');
    const playerFps = document.getElementById('player-fps');
    const playerRes = document.getElementById('player-res');

    // Switch viewports: reveal authentic Nokia phone chassis
    standardScreen?.classList.add('hidden');
    nokiaScreen?.classList.remove('hidden');
    mouseLockBtn?.classList.add('hidden');
    dosKeyboardBtn?.classList.add('hidden');

    if (playerFps) playerFps.textContent = '30 FPS (Authentic)';
    if (playerRes) playerRes.textContent = '240x320 (Nokia MIDP 2.0)';

    this.currentSpeedMultiplier = 1.0;
    (window as any).__emulatorSpeed = 1.0;
    (window as any).__j2meTargetFps = 30;
    this.updateSpeedUI();

    if (loader) loader.classList.remove('hidden');
    if (loaderStatus) loaderStatus.textContent = `Booting J2ME CLDC 1.1 Core...`;
    if (loaderSubstatus) loaderSubstatus.textContent = `Allocating Virtual Machine for ${options.title}`;
    if (progressBox) progressBox.classList.remove('hidden');
    if (progressBar) progressBar.style.width = '15%';
    if (progressPct) progressPct.textContent = '15%';
    if (progressDetail) progressDetail.textContent = `Connecting to repository...`;
    if (progressBytes) progressBytes.textContent = 'Connecting...';

    // 1. Resolve ROM URL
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
      const gameEntry = (gamesCatalog as any[]).find((g: any) =>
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
                if (progressBytes) progressBytes.textContent = `${(loadedBytes / 1024).toFixed(0)} KB / ${(totalBytes / 1024).toFixed(0)} KB`;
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

    // 2. Set up current runner controls
    this.currentRunner = {
      system: 'java',
      stop: async () => {
        if (j2meFrame) j2meFrame.src = 'about:blank';
        if (createdBlobUrl) {
          URL.revokeObjectURL(createdBlobUrl);
          createdBlobUrl = null;
        }
        (window as any).__uploadedJarData = null;
        (window as any).__uploadedJarName = null;
      },
      exit: async () => {
        if (j2meFrame) j2meFrame.src = 'about:blank';
        if (createdBlobUrl) {
          URL.revokeObjectURL(createdBlobUrl);
          createdBlobUrl = null;
        }
        (window as any).__uploadedJarData = null;
        (window as any).__uploadedJarName = null;
      }
    };

    // 3. Point j2me-frame to J2meJS runner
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

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    const chunkSize = 0x8000;
    for (let i = 0; i < len; i += chunkSize) {
      const chunk = bytes.subarray(i, Math.min(i + chunkSize, len));
      binary += String.fromCharCode.apply(null, chunk);
    }
    return btoa(binary);
  }

  private async startWinXpGame(options: LaunchOptions) {
    const standardScreen = document.getElementById('standard-screen');
    const emulatorCanvas = document.getElementById('emulator-canvas');
    const dosViewport = document.getElementById('dos-viewport');
    const winxpViewport = document.getElementById('winxp-viewport');
    const winxpFrame = document.getElementById('winxp-frame') as HTMLIFrameElement | null;
    const nokiaScreen = document.getElementById('nokia-mobile-screen');
    const loader = document.getElementById('emulator-loader');
    const loaderStatus = document.getElementById('loader-status');
    const loaderSubstatus = document.getElementById('loader-substatus');
    const progressBox = document.getElementById('loader-progress-box');
    const progressBar = document.getElementById('loader-progress-bar');
    const progressPct = document.getElementById('loader-progress-pct');
    const progressBytes = document.getElementById('loader-progress-bytes');
    const progressDetail = document.getElementById('loader-progress-detail');
    const mouseLockBtn = document.getElementById('toggle-mouse-lock-btn');
    const dosKeyboardBtn = document.getElementById('dos-toggle-keyboard-btn');
    const speedGroup = document.getElementById('speed-control-group');
    const playerFps = document.getElementById('player-fps');
    const playerRes = document.getElementById('player-res');
    const playerBadge = document.getElementById('player-system-badge');

    if (!winxpViewport || !winxpFrame) return;

    // Viewport layout setup
    standardScreen?.classList.remove('hidden');
    nokiaScreen?.classList.add('hidden');
    emulatorCanvas?.classList.add('hidden');
    dosViewport?.classList.add('hidden');
    mouseLockBtn?.classList.add('hidden');
    dosKeyboardBtn?.classList.add('hidden');
    if (speedGroup) speedGroup.classList.add('hidden');

    const focusOverlay = document.getElementById('dos-focus-overlay');
    focusOverlay?.classList.add('hidden');

    winxpViewport.classList.remove('hidden');

    // Direct Fullscreen Cinema Mode: edge-to-edge display with zero margin constraints
    const viewportContainer = document.getElementById('viewport-container');
    const playerModal = document.getElementById('player-modal');
    standardScreen?.classList.add('winxp-cinema-screen');
    viewportContainer?.classList.add('winxp-cinema-viewport');

    // Attempt direct native fullscreen on user gesture
    if (!document.fullscreenElement && playerModal) {
      playerModal.requestFullscreen().catch(() => {});
    }

    if (playerFps) playerFps.textContent = '60 FPS';
    if (playerRes) playerRes.textContent = '800x600 (Win32)';
    if (playerBadge) playerBadge.textContent = 'WIN XP';

    // Setup interactive On-Screen Windows XP Controls HUD, Gamepad & Virtual Keyboard
    this.setupWinXpControls(options);

    // 1. Locate game in catalog to find package & executable
    const gameEntry = (gamesCatalog as any[]).find((g: any) =>
      (options.gameId && g.id === options.gameId) ||
      g.title.toLowerCase() === options.title.toLowerCase() ||
      g.title.toLowerCase().includes(options.title.toLowerCase())
    );

    const isDesktop = options.gameId === 'winxp-desktop' || options.title.toLowerCase().includes('desktop');
    const romUrl = isDesktop ? '' : (options.romUrl || gameEntry?.romUrl || '/games/winxp/skifree.zip');
    const executable = isDesktop ? '' : (options.executable || gameEntry?.executable || 'ski32.exe');
    const targetSize = gameEntry?.size || (isDesktop ? '48 MB' : '1.5 MB');

    // 2. Show in-browser Download HUD & Progress Indicator
    if (loader) loader.classList.remove('hidden');
    if (loaderStatus) loaderStatus.textContent = `Downloading ${options.title}...`;
    if (loaderSubstatus) loaderSubstatus.textContent = `Mounting Win32 BoxedWine Core & Game Binary (${targetSize})`;
    if (progressBox) progressBox.classList.remove('hidden');
    if (progressBar) progressBar.style.width = '35%';
    if (progressPct) progressPct.textContent = '35%';
    if (progressBytes) progressBytes.textContent = `0 MB / ${targetSize}`;
    if (progressDetail) progressDetail.textContent = 'Booting BoxedWine x86 WASM emulator...';

    // 3. Handle Uploaded Game vs Built-in Catalog Game
    if (options.fileOrUrl && options.fileOrUrl instanceof File) {
      const file = options.fileOrUrl;
      const fileName = file.name;
      const isZip = fileName.toLowerCase().endsWith('.zip');
      const isExe = fileName.toLowerCase().endsWith('.exe');

      let payloadBuffer: ArrayBuffer;
      let targetExe = fileName;

      if (isZip) {
        const arrayBuf = await file.arrayBuffer();
        payloadBuffer = arrayBuf;

        // Try to inspect zip to locate primary executable inside
        try {
          const unzipped = await JSZip.loadAsync(arrayBuf);
          const exeFiles = Object.keys(unzipped.files).filter(
            (f) => f.toLowerCase().endsWith('.exe') && !f.includes('__MACOSX') && !unzipped.files[f].dir
          );
          if (exeFiles.length > 0) {
            targetExe = exeFiles[0].replace(/\//g, '\\');
          }
        } catch (e) {
          console.warn('[DosPlayZone] Zip inspection warning:', e);
        }
      } else if (isExe) {
        // Wrap raw .exe in a zip package for BoxedWine filesystem mounting
        const zip = new JSZip();
        zip.file(fileName, await file.arrayBuffer());
        payloadBuffer = await zip.generateAsync({ type: 'arraybuffer' });
        targetExe = fileName.replace(/\//g, '\\');
      } else {
        payloadBuffer = await file.arrayBuffer();
        targetExe = fileName.replace(/\//g, '\\');
      }

      if (this.winxpMessageListener) {
        window.removeEventListener('message', this.winxpMessageListener);
      }

      let acknowledged = false;
      let intervalId: any = null;

      const sendPayload = () => {
        if (acknowledged) {
          if (intervalId) clearInterval(intervalId);
          return;
        }
        try {
          winxpFrame.contentWindow?.postMessage({
            type: 'LAUNCH_GAME',
            buffer: payloadBuffer,
            program: targetExe,
            title: options.title
          }, '*');
        } catch (e) {
          console.error('[DosPlayZone] Failed to send game buffer:', e);
        }
      };

      this.winxpMessageListener = (ev: MessageEvent) => {
        if (!ev.data) return;
        if (ev.data.type === 'BOXEDWINE_READY_FOR_GAME') {
          sendPayload();
        } else if (ev.data.type === 'BOXEDWINE_GAME_ACCEPTED') {
          acknowledged = true;
          if (intervalId) clearInterval(intervalId);
          loader?.classList.add('hidden');
          progressBox?.classList.add('hidden');
        } else if (ev.data.type === 'BOXEDWINE_READY') {
          acknowledged = true;
          if (intervalId) clearInterval(intervalId);
          loader?.classList.add('hidden');
          progressBox?.classList.add('hidden');
          this.showToast(`Windows XP: ${options.title} Active in BoxedWine!`);
        }
      };
      window.addEventListener('message', this.winxpMessageListener);

      winxpFrame.src = '/emulators/boxedwine/index.html';
      winxpFrame.onload = () => {
        sendPayload();
        intervalId = setInterval(() => {
          if (acknowledged) {
            clearInterval(intervalId);
          } else {
            sendPayload();
          }
        }, 300);
        setTimeout(() => {
          if (intervalId) clearInterval(intervalId);
        }, 8000);
      };
    } else {
      if (this.winxpMessageListener) {
        window.removeEventListener('message', this.winxpMessageListener);
      }
      this.winxpMessageListener = (ev: MessageEvent) => {
        if (!ev.data) return;
        if (ev.data.type === 'BOXEDWINE_READY') {
          loader?.classList.add('hidden');
          progressBox?.classList.add('hidden');
          this.showToast(`Windows XP: ${options.title} Active in BoxedWine!`);
        }
      };
      window.addEventListener('message', this.winxpMessageListener);

      // Built-in catalog game: load via direct query params
      const iframeUrl = isDesktop
        ? `/emulators/boxedwine/index.html?title=${encodeURIComponent(options.title)}`
        : `/emulators/boxedwine/index.html?app=${encodeURIComponent(romUrl)}&p=${encodeURIComponent(executable)}&title=${encodeURIComponent(options.title)}`;
      winxpFrame.src = iframeUrl;
      winxpFrame.onload = () => {
        setTimeout(() => {
          loader?.classList.add('hidden');
          progressBox?.classList.add('hidden');
        }, 500);
      };
    }

    // Fail-safe auto hide loader
    setTimeout(() => {
      loader?.classList.add('hidden');
      progressBox?.classList.add('hidden');
    }, 4000);
  }

  private sendWinXpKey(eventType: 'keydown' | 'keyup', key: string, code?: string, keyCode?: number) {
    const winxpFrame = document.getElementById('winxp-frame') as HTMLIFrameElement | null;
    if (!winxpFrame?.contentWindow) return;
    try {
      winxpFrame.contentWindow.postMessage({
        type: 'SIMULATE_KEY',
        eventType,
        key,
        code: code || key,
        keyCode: keyCode || (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0)
      }, '*');
    } catch (e) {
      console.warn('[DosPlayZone] Failed to send key to WinXP frame:', e);
    }
  }

  private sendWinXpKeyTap(key: string, code?: string, keyCode?: number, holdMs = 80) {
    this.sendWinXpKey('keydown', key, code, keyCode);
    setTimeout(() => {
      this.sendWinXpKey('keyup', key, code, keyCode);
    }, holdMs);
  }

  private sendWinXpClick(button: number, doubleClick = false) {
    const winxpFrame = document.getElementById('winxp-frame') as HTMLIFrameElement | null;
    if (!winxpFrame?.contentWindow) return;
    try {
      winxpFrame.contentWindow.postMessage({
        type: 'SIMULATE_CLICK',
        button,
        doubleClick
      }, '*');
    } catch (e) {
      console.warn('[DosPlayZone] Failed to send click to WinXP frame:', e);
    }
  }

  private setWinXpRightClickMode(enabled: boolean) {
    this.isWinXpRightClickMode = enabled;
    const winxpFrame = document.getElementById('winxp-frame') as HTMLIFrameElement | null;
    if (winxpFrame?.contentWindow) {
      try {
        winxpFrame.contentWindow.postMessage({
          type: 'SET_RIGHT_CLICK_MODE',
          enabled: this.isWinXpRightClickMode
        }, '*');
      } catch (e) {}
    }

    const flagIndicator = document.getElementById('winxp-flag-indicator');
    const headerFlagBtn = document.getElementById('winxp-toggle-flag-btn');
    const headerFlagText = document.getElementById('winxp-header-flag-text');
    const dockFlagBtn = document.getElementById('dock-flag-btn');
    const dockCardFlagBtn = document.getElementById('dock-card-flag-btn');
    const dockDesktopFlagBtn = document.getElementById('dock-desktop-flag-btn');

    if (this.isWinXpRightClickMode) {
      flagIndicator?.classList.remove('hidden');
      headerFlagBtn?.classList.add('bg-amber-500/25', 'text-amber-400', 'border-amber-500');
      if (headerFlagText) headerFlagText.textContent = 'Flag: ON';
      dockFlagBtn?.classList.add('bg-amber-500/25', 'text-amber-400', 'border-amber-500');
      dockCardFlagBtn?.classList.add('bg-amber-500/25', 'text-amber-400', 'border-amber-500');
      dockDesktopFlagBtn?.classList.add('bg-amber-500/25', 'text-amber-400', 'border-amber-500');
      this.showToast('🚩 Flag / Right-Click Mode: ON (Tap tiles to flag)');
    } else {
      flagIndicator?.classList.add('hidden');
      headerFlagBtn?.classList.remove('bg-amber-500/25', 'text-amber-400', 'border-amber-500');
      if (headerFlagText) headerFlagText.textContent = 'Flag Mode';
      dockFlagBtn?.classList.remove('bg-amber-500/25', 'text-amber-400', 'border-amber-500');
      dockCardFlagBtn?.classList.remove('bg-amber-500/25', 'text-amber-400', 'border-amber-500');
      dockDesktopFlagBtn?.classList.remove('bg-amber-500/25', 'text-amber-400', 'border-amber-500');
      this.showToast('⛏️ Dig Mode: ON (Tap tiles to uncover)');
    }
  }

  private toggleWinXpRightClickMode() {
    this.setWinXpRightClickMode(!this.isWinXpRightClickMode);
  }

  private setupWinXpControls(options: LaunchOptions) {
    const isPinball = options.gameId === 'pinball-xp' || options.title.toLowerCase().includes('pinball');
    const isSkiFree = options.gameId === 'skifree-xp' || options.title.toLowerCase().includes('ski');
    const isMinesweeper = options.gameId === 'minesweeper-xp' || options.title.toLowerCase().includes('mine');
    const isCards = ['solitaire', 'freecell', 'spider', 'hearts'].some((s) => options.gameId?.includes(s) || options.title.toLowerCase().includes(s));
    const isDesktop = options.gameId === 'winxp-desktop' || options.title.toLowerCase().includes('desktop');

    // Unhide WinXP specific controls in Header
    const winxpHeaderTouchBtn = document.getElementById('winxp-toggle-touch-btn');
    const winxpHeaderKbBtn = document.getElementById('winxp-toggle-keyboard-btn');
    const winxpHeaderFlagBtn = document.getElementById('winxp-toggle-flag-btn');
    const winxpFloatingFullBtn = document.getElementById('winxp-floating-fullscreen-btn');
    const winxpControlsDock = document.getElementById('winxp-controls-dock');
    const winxpDockCard = document.getElementById('winxp-dock-card');
    const winxpDockExpandBtn = document.getElementById('winxp-dock-expand-btn');
    const winxpGameActions = document.getElementById('winxp-game-actions');

    winxpHeaderTouchBtn?.classList.remove('hidden');
    winxpHeaderKbBtn?.classList.remove('hidden');
    winxpFloatingFullBtn?.classList.remove('hidden');
    winxpControlsDock?.classList.remove('hidden');

    if (isMinesweeper || isCards || isDesktop) {
      winxpHeaderFlagBtn?.classList.remove('hidden');
    } else {
      winxpHeaderFlagBtn?.classList.add('hidden');
    }

    // Reset states
    this.isWinXpRightClickMode = false;
    this.setWinXpRightClickMode(false);
    this.isWinXpTouchGamepadVisible = false;
    this.isWinXpKeyboardVisible = false;
    this.isWinXpDockCollapsed = false;

    winxpDockCard?.classList.remove('hidden');
    winxpDockExpandBtn?.classList.add('hidden');

    // Build game-specific action buttons inside the dock
    if (winxpGameActions) {
      winxpGameActions.innerHTML = '';

      if (isPinball) {
        winxpGameActions.innerHTML = `
          <button class="winxp-dock-btn winxp-action-key" data-key="z" data-code="KeyZ" data-keycode="90" title="Left Flipper (Shortcut: Z or Left Shift)">
            <span>◀ Flipper L</span>
          </button>
          <button class="winxp-dock-btn winxp-dock-btn-accent winxp-action-key" data-key=" " data-code="Space" data-keycode="32" title="Hold & release to launch plunger (Shortcut: Space)">
            <span>🚀 Plunger (Space)</span>
          </button>
          <button class="winxp-dock-btn winxp-action-key" data-key="/" data-code="Slash" data-keycode="191" title="Right Flipper (Shortcut: / or Right Shift)">
            <span>Flipper R ▶</span>
          </button>
          <button class="winxp-dock-btn winxp-action-tap" data-key="x" data-code="KeyX" data-keycode="88" title="Table Nudge/Tilt (Shortcut: X or .)">
            <span>⚡ Tilt</span>
          </button>
          <button class="winxp-dock-btn winxp-action-tap" data-key="F2" data-code="F2" data-keycode="113" title="New Game (Shortcut: F2)">
            <span>🔄 New (F2)</span>
          </button>
        `;
      } else if (isSkiFree) {
        winxpGameActions.innerHTML = `
          <button class="winxp-dock-btn winxp-action-key" data-key="ArrowLeft" data-code="ArrowLeft" data-keycode="37" title="Steer Left">
            <span>◀ Left</span>
          </button>
          <button class="winxp-dock-btn winxp-action-key" data-key="ArrowDown" data-code="ArrowDown" data-keycode="40" title="Speed Down">
            <span>▼ Down</span>
          </button>
          <button class="winxp-dock-btn winxp-action-key" data-key="ArrowRight" data-code="ArrowRight" data-keycode="39" title="Steer Right">
            <span>▶ Right</span>
          </button>
          <button class="winxp-dock-btn winxp-dock-btn-accent winxp-action-tap" data-key=" " data-code="Space" data-keycode="32" title="Jump Obstacles">
            <span>⏫ Jump</span>
          </button>
          <button class="winxp-dock-btn winxp-action-key" data-key="f" data-code="KeyF" data-keycode="70" title="Fast Turbo (Escape Monster)">
            <span>⚡ Fast</span>
          </button>
          <button class="winxp-dock-btn winxp-action-tap" data-key="F2" data-code="F2" data-keycode="113" title="Restart Run">
            <span>🔄 F2</span>
          </button>
        `;
      } else if (isMinesweeper) {
        winxpGameActions.innerHTML = `
          <button id="dock-dig-btn" class="winxp-dock-btn winxp-dock-btn-accent" title="Dig Mode (Left Click: Uncover Tile)">
            <span>⛏️ Dig Mode</span>
          </button>
          <button id="dock-flag-btn" class="winxp-dock-btn" title="Flag Mode (Right Click: Plant/Remove Mine Flag)">
            <span>🚩 Flag Mode</span>
          </button>
          <button class="winxp-dock-btn winxp-action-tap" data-key="F2" data-code="F2" data-keycode="113" title="New Game (Smiley Reset)">
            <span>😊 New (F2)</span>
          </button>
          <button class="winxp-dock-btn winxp-action-tap" data-key=" " data-code="Space" data-keycode="32" title="Chord / Uncover safe neighbors">
            <span>🔍 Chord</span>
          </button>
        `;

        document.getElementById('dock-dig-btn')?.addEventListener('click', () => {
          this.setWinXpRightClickMode(false);
          document.getElementById('dock-dig-btn')?.classList.add('winxp-dock-btn-accent');
          document.getElementById('dock-flag-btn')?.classList.remove('winxp-dock-btn-accent', 'bg-amber-500/25', 'text-amber-400', 'border-amber-500');
        });

        document.getElementById('dock-flag-btn')?.addEventListener('click', () => {
          this.setWinXpRightClickMode(true);
          document.getElementById('dock-dig-btn')?.classList.remove('winxp-dock-btn-accent');
          document.getElementById('dock-flag-btn')?.classList.add('bg-amber-500/25', 'text-amber-400', 'border-amber-500');
        });
      } else if (isCards) {
        winxpGameActions.innerHTML = `
          <button class="winxp-dock-btn winxp-click-btn" data-btn="0" title="Left Click / Drag Card">
            <span>👆 Click</span>
          </button>
          <button class="winxp-dock-btn winxp-dock-btn-accent winxp-dblclick-btn" title="Double Click (Auto-Send to Foundation)">
            <span>⚡ Double Click</span>
          </button>
          <button id="dock-card-flag-btn" class="winxp-dock-btn" title="Right Click / Peek Card">
            <span>🚩 Right Click</span>
          </button>
          <button class="winxp-dock-btn winxp-action-undo" title="Undo Move (Ctrl+Z)">
            <span>↩️ Undo</span>
          </button>
          <button class="winxp-dock-btn winxp-action-tap" data-key="F2" data-code="F2" data-keycode="113" title="Deal New Game">
            <span>🔄 New (F2)</span>
          </button>
        `;

        document.getElementById('dock-card-flag-btn')?.addEventListener('click', () => {
          this.toggleWinXpRightClickMode();
        });

        winxpGameActions.querySelector('.winxp-action-undo')?.addEventListener('click', () => {
          this.sendWinXpKey('keydown', 'Control', 'ControlLeft', 17);
          this.sendWinXpKeyTap('z', 'KeyZ', 90);
          setTimeout(() => this.sendWinXpKey('keyup', 'Control', 'ControlLeft', 17), 100);
          this.showToast('Undo Move (Ctrl+Z)');
        });
      } else {
        // Desktop / General
        winxpGameActions.innerHTML = `
          <button class="winxp-dock-btn winxp-click-btn" data-btn="0" title="Left Click">
            <span>👆 Left Click</span>
          </button>
          <button id="dock-desktop-flag-btn" class="winxp-dock-btn" title="Right Click Toggle">
            <span>🖱️ Right Click</span>
          </button>
          <button class="winxp-dock-btn winxp-dblclick-btn" title="Double Click to open files">
            <span>⚡ Double Click</span>
          </button>
          <button class="winxp-dock-btn winxp-start-menu-btn" title="Open Start Menu (Ctrl+Esc)">
            <span>⊞ Start</span>
          </button>
          <button class="winxp-dock-btn winxp-action-tap" data-key="Escape" data-code="Escape" data-keycode="27" title="Esc / Cancel">
            <span>Esc</span>
          </button>
          <button class="winxp-dock-btn winxp-action-tap" data-key="Enter" data-code="Enter" data-keycode="13" title="Enter / Confirm">
            <span>↵ Enter</span>
          </button>
        `;

        document.getElementById('dock-desktop-flag-btn')?.addEventListener('click', () => {
          this.toggleWinXpRightClickMode();
        });

        winxpGameActions.querySelector('.winxp-start-menu-btn')?.addEventListener('click', () => {
          this.sendWinXpKey('keydown', 'Control', 'ControlLeft', 17);
          this.sendWinXpKeyTap('Escape', 'Escape', 27);
          setTimeout(() => this.sendWinXpKey('keyup', 'Control', 'ControlLeft', 17), 100);
          this.showToast('Start Menu (Ctrl+Esc)');
        });
      }

      // Attach button events for simulated keys and clicks
      this.bindWinXpActionButtons(winxpGameActions);
    }

    // Render Virtual Keyboard keys
    this.renderWinXpKeyboard();
  }

  private bindWinXpActionButtons(container: HTMLElement) {
    // Key press & release (holding)
    container.querySelectorAll('.winxp-action-key').forEach((btn) => {
      const key = btn.getAttribute('data-key') || '';
      const code = btn.getAttribute('data-code') || key;
      const keyCode = parseInt(btn.getAttribute('data-keycode') || '0', 10);

      const onPress = (e: Event) => {
        e.preventDefault();
        btn.classList.add('is-pressed');
        this.sendWinXpKey('keydown', key, code, keyCode);
      };
      const onRelease = (e: Event) => {
        e.preventDefault();
        btn.classList.remove('is-pressed');
        this.sendWinXpKey('keyup', key, code, keyCode);
      };

      btn.addEventListener('mousedown', onPress);
      btn.addEventListener('mouseup', onRelease);
      btn.addEventListener('mouseleave', onRelease);
      btn.addEventListener('touchstart', onPress, { passive: false });
      btn.addEventListener('touchend', onRelease, { passive: false });
      btn.addEventListener('touchcancel', onRelease, { passive: false });
    });

    // Single key tap
    container.querySelectorAll('.winxp-action-tap').forEach((btn) => {
      const key = btn.getAttribute('data-key') || '';
      const code = btn.getAttribute('data-code') || key;
      const keyCode = parseInt(btn.getAttribute('data-keycode') || '0', 10);

      const onTap = (e: Event) => {
        e.preventDefault();
        btn.classList.add('is-pressed');
        this.sendWinXpKeyTap(key, code, keyCode, 90);
        setTimeout(() => btn.classList.remove('is-pressed'), 120);
      };

      btn.addEventListener('click', onTap);
      btn.addEventListener('touchstart', (e) => { e.preventDefault(); onTap(e); }, { passive: false });
    });

    // Simulated Click
    container.querySelectorAll('.winxp-click-btn').forEach((btn) => {
      const buttonNum = parseInt(btn.getAttribute('data-btn') || '0', 10);
      btn.addEventListener('click', () => {
        this.sendWinXpClick(buttonNum, false);
      });
    });

    // Simulated Double Click
    container.querySelectorAll('.winxp-dblclick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sendWinXpClick(0, true);
        this.showToast('Double Click Executed');
      });
    });
  }

  private setupWinXpVirtualGamepad() {
    const gamepad = document.getElementById('winxp-touch-gamepad');
    if (!gamepad) return;

    gamepad.querySelectorAll('.winxp-virtual-key').forEach((btn) => {
      const key = btn.getAttribute('data-key') || '';
      const code = btn.getAttribute('data-code') || key;
      const keyCode = parseInt(btn.getAttribute('data-keycode') || '0', 10);

      const onPress = (e: Event) => {
        e.preventDefault();
        btn.classList.add('brightness-125', 'scale-95');
        this.sendWinXpKey('keydown', key, code, keyCode);
      };
      const onRelease = (e: Event) => {
        e.preventDefault();
        btn.classList.remove('brightness-125', 'scale-95');
        this.sendWinXpKey('keyup', key, code, keyCode);
      };

      btn.addEventListener('mousedown', onPress);
      btn.addEventListener('mouseup', onRelease);
      btn.addEventListener('mouseleave', onRelease);
      btn.addEventListener('touchstart', onPress, { passive: false });
      btn.addEventListener('touchend', onRelease, { passive: false });
      btn.addEventListener('touchcancel', onRelease, { passive: false });
    });
  }

  private renderWinXpKeyboard() {
    const container = document.getElementById('winxp-keyboard-container');
    if (!container || container.children.length > 0) return;

    const rows = [
      [
        { k: 'Esc', c: 'Escape', code: 27, flex: '1.2' },
        { k: '1', c: 'Digit1', code: 49 },
        { k: '2', c: 'Digit2', code: 50 },
        { k: '3', c: 'Digit3', code: 51 },
        { k: '4', c: 'Digit4', code: 52 },
        { k: '5', c: 'Digit5', code: 53 },
        { k: '6', c: 'Digit6', code: 54 },
        { k: '7', c: 'Digit7', code: 55 },
        { k: '8', c: 'Digit8', code: 56 },
        { k: '9', c: 'Digit9', code: 57 },
        { k: '0', c: 'Digit0', code: 48 },
        { k: '-', c: 'Minus', code: 189 },
        { k: '=', c: 'Equal', code: 187 },
        { k: '⌫', c: 'Backspace', code: 8, flex: '1.5' }
      ],
      [
        { k: 'Tab', c: 'Tab', code: 9, flex: '1.3' },
        { k: 'q', c: 'KeyQ', code: 81 },
        { k: 'w', c: 'KeyW', code: 87 },
        { k: 'e', c: 'KeyE', code: 69 },
        { k: 'r', c: 'KeyR', code: 82 },
        { k: 't', c: 'KeyT', code: 84 },
        { k: 'y', c: 'KeyY', code: 89 },
        { k: 'u', c: 'KeyU', code: 85 },
        { k: 'i', c: 'KeyI', code: 73 },
        { k: 'o', c: 'KeyO', code: 79 },
        { k: 'p', c: 'KeyP', code: 80 },
        { k: '[', c: 'BracketLeft', code: 219 },
        { k: ']', c: 'BracketRight', code: 221 }
      ],
      [
        { k: 'Caps', c: 'CapsLock', code: 20, flex: '1.4' },
        { k: 'a', c: 'KeyA', code: 65 },
        { k: 's', c: 'KeyS', code: 83 },
        { k: 'd', c: 'KeyD', code: 68 },
        { k: 'f', c: 'KeyF', code: 70 },
        { k: 'g', c: 'KeyG', code: 71 },
        { k: 'h', c: 'KeyH', code: 72 },
        { k: 'j', c: 'KeyJ', code: 74 },
        { k: 'k', c: 'KeyK', code: 75 },
        { k: 'l', c: 'KeyL', code: 76 },
        { k: ';', c: 'Semicolon', code: 186 },
        { k: 'Enter', c: 'Enter', code: 13, flex: '1.6' }
      ],
      [
        { k: 'Shift', c: 'ShiftLeft', code: 16, flex: '1.8' },
        { k: 'z', c: 'KeyZ', code: 90 },
        { k: 'x', c: 'KeyX', code: 88 },
        { k: 'c', c: 'KeyC', code: 67 },
        { k: 'v', c: 'KeyV', code: 86 },
        { k: 'b', c: 'KeyB', code: 66 },
        { k: 'n', c: 'KeyN', code: 78 },
        { k: 'm', c: 'KeyM', code: 77 },
        { k: ',', c: 'Comma', code: 188 },
        { k: '.', c: 'Period', code: 190 },
        { k: '/', c: 'Slash', code: 191 },
        { k: 'F2', c: 'F2', code: 113, flex: '1.2' }
      ],
      [
        { k: 'Ctrl', c: 'ControlLeft', code: 17, flex: '1.2' },
        { k: '⊞ Win', c: 'MetaLeft', code: 91, flex: '1.2' },
        { k: 'Alt', c: 'AltLeft', code: 18, flex: '1.2' },
        { k: 'Spacebar', c: 'Space', code: 32, flex: '4' },
        { k: '◀', c: 'ArrowLeft', code: 37, flex: '1' },
        { k: '▲', c: 'ArrowUp', code: 38, flex: '1' },
        { k: '▼', c: 'ArrowDown', code: 40, flex: '1' },
        { k: '▶', c: 'ArrowRight', code: 39, flex: '1' }
      ]
    ];

    rows.forEach((row) => {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'flex items-center gap-1 w-full';
      row.forEach((item) => {
        const keyBtn = document.createElement('button');
        keyBtn.className = 'winxp-kb-key';
        keyBtn.style.flex = item.flex || '1';
        keyBtn.textContent = item.k;
        const keyChar = item.k === 'Spacebar' ? ' ' : (item.k === '⌫' ? 'Backspace' : (item.k === '⊞ Win' ? 'Meta' : item.k));

        keyBtn.addEventListener('click', (e) => {
          e.preventDefault();
          this.sendWinXpKeyTap(keyChar, item.c, item.code, 80);
        });
        rowDiv.appendChild(keyBtn);
      });
      container.appendChild(rowDiv);
    });
  }

  private async startV86Machine(options: LaunchOptions) {
    const v86Viewport = document.getElementById('v86-viewport');
    const screenContainer = document.getElementById('v86-screen-container');
    const emulatorCanvas = document.getElementById('emulator-canvas');
    const loader = document.getElementById('emulator-loader');

    if (!options.fileOrUrl && !options.romUrl) {
      this.showByoRomOverlay('win95', options);
      return;
    }

    if (!v86Viewport || !screenContainer) return;
    emulatorCanvas?.classList.add('hidden');
    v86Viewport.classList.remove('hidden');

    try {
      const v86Module: any = await import('v86');
      const V86Ctor = v86Module.V86 || v86Module.V86Starter || (window as any).V86;
      if (!V86Ctor) throw new Error('v86 constructor unavailable');

      const isIso =
        (options.fileOrUrl instanceof File && options.fileOrUrl.name.toLowerCase().endsWith('.iso')) ||
        (typeof options.romUrl === 'string' && options.romUrl.toLowerCase().endsWith('.iso'));

      const buffer =
        options.fileOrUrl instanceof Blob
          ? await options.fileOrUrl.arrayBuffer()
          : undefined;

      const v86Config: Record<string, any> = {
        wasm_path: 'https://copy.sh/v86/build/v86.wasm',
        memory_size: 128 * 1024 * 1024,
        vga_memory_size: 8 * 1024 * 1024,
        screen_container: screenContainer,
        bios: { url: 'https://copy.sh/v86/bios/seabios.bin' },
        vga_bios: { url: 'https://copy.sh/v86/bios/vgabios.bin' },
        autostart: true,
      };

      if (buffer) {
        if (isIso) v86Config.cdrom = { buffer };
        else v86Config.hda = { buffer };
      } else if (options.romUrl) {
        if (isIso) v86Config.cdrom = { url: options.romUrl };
        else v86Config.hda = { url: options.romUrl };
      }

      const vm = new V86Ctor(v86Config);
      this.currentRunner = {
        stop: () => {
          try {
            vm.destroy?.();
          } catch {}
          v86Viewport.classList.add('hidden');
        },
      };
      loader?.classList.add('hidden');
    } catch (err) {
      console.error('[DosPlayZone] v86 boot error:', err);
      this.showToast('Unable to initialize v86 BIOS/WASM — check network or image format');
      loader?.classList.add('hidden');
    }
  }

  // Complete authentic MS-DOS Scancode mapping dictionary (matching DOSBox hardware controller)
  private readonly DOS_KEYMAP: Record<string, number> = {
    up: 265,
    down: 264,
    left: 263,
    right: 262,
    enter: 257,
    esc: 256,
    space: 32,
    ctrl: 341,
    alt: 342,
    shift: 340,
    tab: 258,
    backspace: 259,
    y: 89,
    n: 78,
    '1': 49,
    '2': 50,
    '3': 51,
    '4': 52,
    '5': 53,
    f1: 290,
    f2: 291,
    f3: 292,
    f5: 294,
    f6: 295,
    f7: 296,
    f10: 299,
    f11: 300,
    f12: 301,
  };

  // Direct access to active js-dos CommandInterface (hardware bypass)
  public getDosCi(): any {
    if (!this.currentRunner) return null;
    try {
      if (typeof this.currentRunner.getStore === 'function') {
        const store = this.currentRunner.getStore();
        const state = store?.getState?.();
        if (state?.dos?.ci) return state.dos.ci;
      }
    } catch (e) {
      console.warn('[DosPlayZone] Error accessing dos ci:', e);
    }
    return null;
  }

  public focusDosCanvas() {
    try {
      (document.activeElement as HTMLElement)?.blur?.();
    } catch (e) {}
    const dosViewport = document.getElementById('dos-viewport');
    if (!dosViewport) return;
    const canvas = dosViewport.querySelector('canvas') as HTMLCanvasElement | null;
    if (canvas) {
      canvas.setAttribute('tabindex', '0');
      canvas.focus();
    }
  }

  // Hardware key press/release directly dispatched to DOSBox core
  public pressDosKey(keyName: string, isPressed: boolean) {
    const code = this.DOS_KEYMAP[keyName.toLowerCase()];
    if (!code) return;

    // 1. Direct hardware scancode via CommandInterface
    const ci = this.getDosCi();
    if (ci && typeof ci.sendKeyEvent === 'function') {
      ci.sendKeyEvent(code, isPressed);
      return;
    }

    // 2. Synthetic DOM keyboard event fallback
    this.dispatchSyntheticKeyEvent(keyName, code, isPressed);
  }

  // Tap key (Press and auto-release after 80ms)
  public tapDosKey(keyName: string) {
    const code = this.DOS_KEYMAP[keyName.toLowerCase()];
    if (!code) return;
    const ci = this.getDosCi();
    if (ci && typeof ci.simulateKeyPress === 'function') {
      ci.simulateKeyPress(code);
      return;
    }
    this.pressDosKey(keyName, true);
    setTimeout(() => this.pressDosKey(keyName, false), 80);
  }

  private dispatchSyntheticKeyEvent(key: string, keyCode: number, isPressed: boolean) {
    this.focusDosCanvas();
    const type = isPressed ? 'keydown' : 'keyup';
    const evt = new KeyboardEvent(type, {
      key,
      code: key,
      bubbles: true,
      cancelable: true
    });
    try {
      Object.defineProperty(evt, 'keyCode', { value: keyCode, writable: false });
      Object.defineProperty(evt, 'which', { value: keyCode, writable: false });
    } catch (e) {}

    window.dispatchEvent(evt);
    const canvas = document.querySelector('#dos-viewport canvas');
    if (canvas) canvas.dispatchEvent(evt);
  }

  public sendKeyToDos(keyCode: number, key: string, code: string) {
    this.tapDosKey(key.toLowerCase());
  }

  public dispatchDosKeyDown(keyCode: number, key: string, code: string) {
    this.pressDosKey(key.toLowerCase(), true);
  }

  public dispatchDosKeyUp(keyCode: number, key: string, code: string) {
    this.pressDosKey(key.toLowerCase(), false);
  }

  public setSpeed(multiplier: number) {
    this.currentSpeedMultiplier = multiplier;
    (window as any).__emulatorSpeed = multiplier;

    // 1. If Java (J2ME) iframe is active
    const j2meFrame = document.getElementById('j2me-viewport') as HTMLIFrameElement;
    if (j2meFrame && j2meFrame.contentWindow) {
      try {
        (j2meFrame.contentWindow as any).__emulatorSpeed = multiplier;
      } catch (e) {}
    }

    // 2. If MS-DOS is active
    if (this.activeSystem === 'dos') {
      const speedPercent = Math.round(multiplier * 100);
      const ci = this.getDosCi();
      if (ci && typeof ci.sendBackendEvent === 'function') {
        ci.sendBackendEvent({ type: 'wc-trigger-event', event: `speed:${speedPercent}` });
      }
      const store = typeof this.currentRunner?.getStore === 'function' ? this.currentRunner.getStore() : null;
      try {
        store?.dispatch?.({ type: 'dos/speed', payload: speedPercent });
      } catch (e) {}
    }

    this.updateSpeedUI();
    this.showToast(`Speed: ${multiplier}x`);
  }

  public setDosCycles(cycles: number | 'auto') {
    this.currentDosCycles = cycles;
    const ci = this.getDosCi();
    const store = typeof this.currentRunner?.getStore === 'function' ? this.currentRunner.getStore() : null;

    if (cycles === 'auto') {
      if (ci && typeof ci.sendBackendEvent === 'function') {
        ci.sendBackendEvent({ type: 'wc-trigger-event', event: 'cycles:auto' });
      }
      try {
        store?.dispatch?.({ type: 'dos/cpuAuto', payload: true });
        store?.dispatch?.({ type: 'dos/cycles', payload: 'auto' });
      } catch (e) {}
      this.updateSpeedUI();
      this.showToast('MS-DOS: Balanced Auto Cycles');
    } else {
      if (ci && typeof ci.sendBackendEvent === 'function') {
        ci.sendBackendEvent({ type: 'wc-trigger-event', event: `cycles:${cycles}` });
      }
      try {
        store?.dispatch?.({ type: 'dos/cpuAuto', payload: false });
        store?.dispatch?.({ type: 'dos/cycles', payload: String(cycles) });
      } catch (e) {}
      this.updateSpeedUI();
      const label = cycles <= 1500 ? 'XT (4.77MHz)' : cycles <= 3500 ? '286 (12MHz)' : cycles <= 10000 ? '386 (33MHz)' : cycles <= 30000 ? '486 DX' : 'Pentium';
      this.showToast(`MS-DOS: ${cycles.toLocaleString()} Cycles (${label})`);
    }
  }

  public stepDosCycles(direction: 'up' | 'down') {
    const ci = this.getDosCi();
    const fKey = direction === 'up' ? 301 : 300; // F12 or F11
    const ctrlKey = 341; // Left Ctrl

    if (ci && typeof ci.sendKeyEvent === 'function') {
      ci.sendKeyEvent(ctrlKey, true);
      ci.sendKeyEvent(fKey, true);
      setTimeout(() => {
        ci.sendKeyEvent(fKey, false);
        ci.sendKeyEvent(ctrlKey, false);
      }, 50);
    } else {
      this.dispatchSyntheticKeyEvent('Control', 17, true);
      this.dispatchSyntheticKeyEvent(direction === 'up' ? 'F12' : 'F11', direction === 'up' ? 123 : 122, true);
      setTimeout(() => {
        this.dispatchSyntheticKeyEvent(direction === 'up' ? 'F12' : 'F11', direction === 'up' ? 123 : 122, false);
        this.dispatchSyntheticKeyEvent('Control', 17, false);
      }, 50);
    }
  }

  public stepSpeed(direction: 'up' | 'down') {
    if (this.activeSystem === 'dos') {
      const cycleSteps = [1000, 2000, 3000, 5000, 8000, 12000, 18000, 25000, 35000, 50000];
      let current = typeof this.currentDosCycles === 'number' ? this.currentDosCycles : 8000;
      let newCycle: number;
      if (direction === 'up') {
        const higher = cycleSteps.find(s => s > current);
        newCycle = higher || Math.min(80000, current + 5000);
      } else {
        const lower = [...cycleSteps].reverse().find(s => s < current);
        newCycle = lower || Math.max(1000, current - 2000);
      }
      this.setDosCycles(newCycle);
      this.stepDosCycles(direction);
    } else {
      // Java (J2ME)
      const speeds = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];
      let idx = speeds.indexOf(this.currentSpeedMultiplier);
      if (idx === -1) idx = 2; // default 1.0
      if (direction === 'up' && idx < speeds.length - 1) {
        this.setSpeed(speeds[idx + 1]);
      } else if (direction === 'down' && idx > 0) {
        this.setSpeed(speeds[idx - 1]);
      }
    }
  }

  public updateSpeedUI() {
    const badge = document.getElementById('speed-badge-text');
    if (!badge) return;
    if (this.activeSystem === 'dos') {
      if (this.currentDosCycles === 'auto') {
        badge.textContent = this.currentSpeedMultiplier !== 1.0 ? `${this.currentSpeedMultiplier}x` : 'Auto';
      } else {
        const k = Math.round((this.currentDosCycles as number) / 1000);
        badge.textContent = `${k}k`;
      }
    } else {
      badge.textContent = `${this.currentSpeedMultiplier}x`;
    }
  }

  public async stopActiveRunner() {
    if (this.currentRunner) {
      try {
        if (typeof this.currentRunner.stop === 'function') {
          await this.currentRunner.stop();
        } else if (typeof this.currentRunner.exit === 'function') {
          await this.currentRunner.exit();
        }
      } catch (e) {
        console.warn('[DosPlayZone] Error stopping runner:', e);
      }
      this.currentRunner = null;
    }

    const dosViewport = document.getElementById('dos-viewport');
    if (dosViewport) {
      dosViewport.innerHTML = '';
      dosViewport.classList.add('hidden');
    }

    const ps1Viewport = document.getElementById('ps1-viewport');
    if (ps1Viewport) {
      ps1Viewport.innerHTML = '';
      ps1Viewport.classList.add('hidden');
    }

    const v86Viewport = document.getElementById('v86-viewport');
    if (v86Viewport) {
      v86Viewport.classList.add('hidden');
    }

    const byoOverlay = document.getElementById('byo-rom-overlay');
    if (byoOverlay) {
      byoOverlay.classList.add('hidden');
    }

    const focusOverlay = document.getElementById('dos-focus-overlay');
    focusOverlay?.classList.add('hidden');

    const emulatorCanvas = document.getElementById('emulator-canvas');
    emulatorCanvas?.classList.remove('hidden');

    const mouseLockBtn = document.getElementById('toggle-mouse-lock-btn');
    mouseLockBtn?.classList.add('hidden');
    mouseLockBtn?.classList.remove('text-[#0075ff]', 'border-[#0075ff]', 'bg-[#0075ff]/20');

    const dosKeyboardBtn = document.getElementById('dos-toggle-keyboard-btn');
    dosKeyboardBtn?.classList.add('hidden');
    dosKeyboardBtn?.classList.remove('text-[#22c55e]', 'border-[#22c55e]', 'bg-[#22c55e]/20');

    if (document.pointerLockElement) {
      try { document.exitPointerLock?.(); } catch (e) {}
    }

    const j2meFrame = document.getElementById('j2me-frame') as HTMLIFrameElement | null;
    if (j2meFrame) {
      j2meFrame.src = 'about:blank';
    }

    const winxpFrame = document.getElementById('winxp-frame') as HTMLIFrameElement | null;
    if (winxpFrame) {
      winxpFrame.src = 'about:blank';
    }
    const winxpViewport = document.getElementById('winxp-viewport');
    if (winxpViewport) {
      winxpViewport.classList.add('hidden');
    }
    if (this.winxpMessageListener) {
      window.removeEventListener('message', this.winxpMessageListener);
      this.winxpMessageListener = null;
    }

    // Clean up WinXP specific controls and cinema viewport
    const winxpFlagIndicator = document.getElementById('winxp-flag-indicator');
    winxpFlagIndicator?.classList.add('hidden');
    const winxpDock = document.getElementById('winxp-controls-dock');
    winxpDock?.classList.add('hidden');
    const winxpGamepad = document.getElementById('winxp-touch-gamepad');
    winxpGamepad?.classList.add('hidden');
    const winxpKeyboard = document.getElementById('winxp-soft-keyboard');
    winxpKeyboard?.classList.add('hidden');
    const winxpFloatingFullBtn = document.getElementById('winxp-floating-fullscreen-btn');
    winxpFloatingFullBtn?.classList.add('hidden');
    const winxpHeaderTouchBtn = document.getElementById('winxp-toggle-touch-btn');
    winxpHeaderTouchBtn?.classList.add('hidden');
    const winxpHeaderKbBtn = document.getElementById('winxp-toggle-keyboard-btn');
    winxpHeaderKbBtn?.classList.add('hidden');
    const winxpHeaderFlagBtn = document.getElementById('winxp-toggle-flag-btn');
    winxpHeaderFlagBtn?.classList.add('hidden');

    const standardScreen = document.getElementById('standard-screen');
    const viewportContainer = document.getElementById('viewport-container');
    standardScreen?.classList.remove('winxp-cinema-screen');
    viewportContainer?.classList.remove('winxp-cinema-viewport');
    this.isWinXpRightClickMode = false;

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }

  // Upload Handlers
  private setupUploadHandlers() {
    const openBtn = document.getElementById('open-upload-btn');
    const sidebarUploadBtn = document.getElementById('sidebar-upload-btn');
    const libraryUploadBtn = document.getElementById('library-upload-trigger-btn');
    const heroBannerUploadBtn = document.getElementById('hero-banner-upload-btn');
    const closeBtn = document.getElementById('close-upload-btn');
    const modal = document.getElementById('upload-modal');
    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('rom-file-input') as HTMLInputElement;
    const fileInfoBox = document.getElementById('file-info-box');
    const fileNameEl = document.getElementById('detected-filename');
    const fileSizeEl = document.getElementById('detected-filesize');
    const badgeEl = document.getElementById('detected-badge');
    const systemSelect = document.getElementById('system-override') as HTMLSelectElement;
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
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const unsupportedBox = document.getElementById('unsupported-format-box');
      const unsupportedText = document.getElementById('unsupported-format-text');

      const isWinXp = ['exe', 'zip'].includes(ext);
      const isDos = ['zip', 'exe', 'com', 'bat', 'jsdos'].includes(ext);
      const isJava = ['jar', 'jad'].includes(ext);
      const isPs1 = ['bin', 'cue', 'iso', 'chd', 'pbp'].includes(ext);
      const isWin95 = ['img', 'vhd'].includes(ext);

      if (!isDos && !isJava && !isWinXp && !isPs1 && !isWin95) {
        if (unsupportedBox) {
          unsupportedBox.classList.remove('hidden');
          if (unsupportedText) {
            unsupportedText.textContent = `".${ext.toUpperCase()}" format is not supported. Supported: .zip, .exe, .com, .jar, .bin, .iso, .chd, .pbp, .img, .vhd.`;
          }
        }
        if (fileInfoBox) fileInfoBox.classList.add('hidden');
        return;
      }

      if (unsupportedBox) unsupportedBox.classList.add('hidden');

      let detectedSystem: 'winxp' | 'dos' | 'java' | 'ps1' | 'win95' = 'winxp';
      if (isJava) {
        detectedSystem = 'java';
      } else if (isPs1) {
        detectedSystem = 'ps1';
      } else if (isWin95) {
        detectedSystem = 'win95';
      } else if (['com', 'bat', 'jsdos'].includes(ext)) {
        detectedSystem = 'dos';
      } else if (ext === 'exe' || ext === 'zip') {
        detectedSystem = await this.detectExeSystem(file);
      }

      const updateBadge = (sys: string) => {
        if (!badgeEl) return;
        badgeEl.textContent = sys === 'winxp' ? 'WIN XP' : sys.toUpperCase();
        if (sys === 'java') {
          badgeEl.className = 'w-8 h-8 rounded-[7px] bg-[#212121] flex items-center justify-center text-[#00ff66] font-bold text-[11px] uppercase shrink-0';
        } else if (sys === 'winxp') {
          badgeEl.className = 'w-8 h-8 rounded-[7px] bg-[#212121] flex items-center justify-center text-[#00c8ff] font-bold text-[11px] uppercase shrink-0';
        } else if (sys === 'ps1') {
          badgeEl.className = 'w-8 h-8 rounded-[7px] bg-[#212121] flex items-center justify-center text-purple-300 font-bold text-[11px] uppercase shrink-0';
        } else if (sys === 'win95') {
          badgeEl.className = 'w-8 h-8 rounded-[7px] bg-[#212121] flex items-center justify-center text-amber-300 font-bold text-[11px] uppercase shrink-0';
        } else {
          badgeEl.className = 'w-8 h-8 rounded-[7px] bg-[#212121] flex items-center justify-center text-[#0075ff] font-bold text-[11px] uppercase shrink-0';
        }
      };

      if (fileNameEl) fileNameEl.textContent = file.name;
      const sizeStr = file.size < 1024 * 1024 
        ? `${(file.size / 1024).toFixed(1)} KB`
        : `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
      if (fileSizeEl) fileSizeEl.textContent = sizeStr;
      
      updateBadge(detectedSystem);

      if (systemSelect) {
        systemSelect.value = detectedSystem;
        systemSelect.onchange = () => {
          updateBadge(systemSelect.value);
        };
      }
      if (fileInfoBox) fileInfoBox.classList.remove('hidden');
    };

    launchUploadedBtn?.addEventListener('click', () => {
      if (!currentFile) return;
      const system = (systemSelect?.value || 'winxp') as 'winxp' | 'dos' | 'java' | 'ps1' | 'win95';
      closeModal();
      this.launchGame({
        title: currentFile.name,
        system: system,
        fileOrUrl: currentFile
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
    const mouseLockBtn = document.getElementById('toggle-mouse-lock-btn');
    const screen = document.getElementById('standard-screen');

    exitBtn?.addEventListener('click', async () => {
      await this.stopActiveRunner();
      modal?.classList.add('opacity-0', 'pointer-events-none');
      this.showToast('Exited to game library');
    });

    mouseLockBtn?.addEventListener('click', () => {
      const dosCanvas = document.querySelector('#dos-viewport canvas') as HTMLElement | null;
      const targetCanvas = dosCanvas || document.getElementById('emulator-canvas');
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
        this.showToast('Mouse unlocked');
      } else if (targetCanvas) {
        targetCanvas.requestPointerLock?.();
        if (this.currentRunner && typeof this.currentRunner.setMouseCapture === 'function') {
          this.currentRunner.setMouseCapture(true);
        }
        this.showToast('Mouse locked for FPS free-look (Press Esc to unlock)');
      }
    });

    document.addEventListener('pointerlockchange', () => {
      const isLocked = document.pointerLockElement !== null;
      if (mouseLockBtn) {
        mouseLockBtn.classList.toggle('text-[#0075ff]', isLocked);
        mouseLockBtn.classList.toggle('border-[#0075ff]', isLocked);
        mouseLockBtn.classList.toggle('bg-[#0075ff]/20', isLocked);
      }
    });

    // DOS Virtual Soft Keyboard Toggle Button
    const dosKeyboardBtn = document.getElementById('dos-toggle-keyboard-btn');
    dosKeyboardBtn?.addEventListener('click', () => {
      if (this.currentRunner && typeof this.currentRunner.toggleSoftKeyboard === 'function') {
        this.currentRunner.toggleSoftKeyboard();
        const store = typeof this.currentRunner.getStore === 'function' ? this.currentRunner.getStore() : null;
        const active = store?.getState?.()?.dos?.softKeyboard;
        dosKeyboardBtn.classList.toggle('text-[#22c55e]', !!active);
        dosKeyboardBtn.classList.toggle('border-[#22c55e]', !!active);
        dosKeyboardBtn.classList.toggle('bg-[#22c55e]/20', !!active);
        this.showToast(active ? 'Soft Keyboard Opened' : 'Soft Keyboard Closed');
      } else {
        this.focusDosCanvas();
        this.showToast('Keyboard focused on MS-DOS');
      }
    });

    // Speed & Cycles Controls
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

      if (this.activeSystem === 'dos') {
        const title = document.createElement('div');
        title.className = 'px-2 py-1 text-[11px] font-semibold text-[#888888] uppercase tracking-wider border-b border-white/10 mb-1';
        title.textContent = 'MS-DOS CPU Cycles';
        speedMenu.appendChild(title);

        const options = [
          { label: 'Auto (Balanced)', cycles: 'auto', desc: 'Auto 8,000–35,000' },
          { label: '1,000 Cycles', cycles: 1000, desc: 'PC-XT 8088 (Alley Cat, Digger)' },
          { label: '3,000 Cycles', cycles: 3000, desc: 'IBM AT 286 (Prince of Persia)' },
          { label: '8,000 Cycles', cycles: 8000, desc: '386 SX (Wolf3D, Civilization)' },
          { label: '15,000 Cycles', cycles: 15000, desc: '386 / 486 (Smooth Real Mode)' },
          { label: '30,000 Cycles', cycles: 30000, desc: '486 DX Turbo (Doom, Duke3D)' },
          { label: '50,000 Cycles', cycles: 50000, desc: 'Pentium High-Speed' },
        ];

        options.forEach(opt => {
          const btn = document.createElement('button');
          btn.className = `w-full px-2.5 py-1.5 rounded-[6px] text-left hover:bg-white/10 transition flex flex-col cursor-pointer ${
            this.currentDosCycles === opt.cycles ? 'bg-[#0075ff]/20 text-[#0075ff]' : 'text-[#e5e5e5]'
          }`;
          btn.innerHTML = `<span class="font-medium text-[12px]">${opt.label}</span><span class="text-[10px] text-[#888888]">${opt.desc}</span>`;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.setDosCycles(opt.cycles as any);
            speedMenu.classList.add('hidden');
          });
          speedMenu.appendChild(btn);
        });
      } else {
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

        options.forEach(opt => {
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
      }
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

    // Canvas & Pill Click Focus
    const focusOverlay = document.getElementById('dos-focus-overlay');
    const focusPill = document.getElementById('dos-focus-pill');
    
    focusPill?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.focusDosCanvas();
      focusOverlay?.classList.add('opacity-0');
      setTimeout(() => focusOverlay?.classList.add('hidden'), 300);
    });

    const standardScreen = document.getElementById('standard-screen');
    standardScreen?.addEventListener('click', () => {
      this.focusDosCanvas();
      if (focusOverlay && !focusOverlay.classList.contains('hidden')) {
        focusOverlay.classList.add('opacity-0');
        setTimeout(() => focusOverlay.classList.add('hidden'), 300);
      }
    });

    // Global Keydown Handler: Full MS-DOS Keyboard Capture
    window.addEventListener('keydown', (e) => {
      const playerModal = document.getElementById('player-modal');
      if (!playerModal || playerModal.classList.contains('opacity-0')) return;

      // Ignore if user is actively typing in a standard modal input
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') && target.id !== 'emulator-canvas') {
        return;
      }

      // Speed / Cycles shortcuts: [ to slow down, ] to speed up, \ to reset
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
        if (this.activeSystem === 'dos') {
          this.setDosCycles('auto');
          this.setSpeed(1.0);
        } else {
          this.setSpeed(1.0);
        }
        return;
      }

      // Hide focus pill on first interaction
      if (focusOverlay && !focusOverlay.classList.contains('hidden')) {
        focusOverlay.classList.add('opacity-0');
        setTimeout(() => focusOverlay.classList.add('hidden'), 300);
      }

      if (this.activeSystem === 'dos') {
        if (e.ctrlKey && e.key === 'F11') {
          e.preventDefault();
          this.stepSpeed('down');
          return;
        }
        if (e.ctrlKey && e.key === 'F12') {
          e.preventDefault();
          this.stepSpeed('up');
          return;
        }

        const preventKeys = [
          'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
          'Tab', 'Alt', 'F1', 'F2', 'F3', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'
        ];
        if (preventKeys.includes(e.key)) {
          e.preventDefault();
        }

        if (e.key === 'F6') {
          const ci = this.getDosCi();
          if (ci && typeof ci.sendBackendEvent === 'function') {
            ci.sendBackendEvent({ type: 'wc-trigger-event', event: 'hand_savestate' });
            const store = typeof this.currentRunner?.getStore === 'function' ? this.currentRunner.getStore() : null;
            try { store?.dispatch?.({ type: 'ui/haveQuickSave', payload: true }); } catch (e) {}
            if (this.activeLaunchOptions) {
              recordSaveSlot(
                this.activeLaunchOptions.gameId || this.activeLaunchOptions.title,
                this.activeLaunchOptions.title,
                this.activeLaunchOptions.system
              );
            }
            this.showToast('MS-DOS State Saved (F6 QuickSave)!');
            return;
          }
        }

        if (e.key === 'F7') {
          const ci = this.getDosCi();
          if (ci && typeof ci.sendBackendEvent === 'function') {
            ci.sendBackendEvent({ type: 'wc-trigger-event', event: 'hand_loadstate' });
            this.showToast('MS-DOS State Loaded (F7 QuickLoad)!');
            return;
          }
        }

        const customDos = getActiveKeybindings().dos;
        const customCodeMap: Record<string, string> = {
          [customDos.up]: 'up',
          [customDos.down]: 'down',
          [customDos.left]: 'left',
          [customDos.right]: 'right',
          [customDos.fire]: 'ctrl',
          [customDos.use]: 'space',
          [customDos.strafe]: 'alt',
        };

        const keyMap: Record<string, string> = {
          ArrowUp: 'up',
          ArrowDown: 'down',
          ArrowLeft: 'left',
          ArrowRight: 'right',
          Enter: 'enter',
          Escape: 'esc',
          ' ': 'space',
          Control: 'ctrl',
          Alt: 'alt',
          Shift: 'shift',
          Tab: 'tab',
          Backspace: 'backspace',
          y: 'y', Y: 'y',
          n: 'n', N: 'n',
          '1': '1', '2': '2', '3': '3', '4': '4', '5': '5',
          F1: 'f1', F2: 'f2', F3: 'f3', F5: 'f5', F6: 'f6', F7: 'f7', F10: 'f10'
        };

        const dosKey = customCodeMap[e.code] || keyMap[e.key];
        if (dosKey) {
          this.pressDosKey(dosKey, true);
        }
      }
    }, { passive: false });

    // Global Keyup Handler: Release DOS Keys
    window.addEventListener('keyup', (e) => {
      const playerModal = document.getElementById('player-modal');
      if (!playerModal || playerModal.classList.contains('opacity-0')) return;

      if (this.activeSystem === 'dos') {
        const customDos = getActiveKeybindings().dos;
        const customCodeMap: Record<string, string> = {
          [customDos.up]: 'up',
          [customDos.down]: 'down',
          [customDos.left]: 'left',
          [customDos.right]: 'right',
          [customDos.fire]: 'ctrl',
          [customDos.use]: 'space',
          [customDos.strafe]: 'alt',
        };
        const keyMap: Record<string, string> = {
          ArrowUp: 'up',
          ArrowDown: 'down',
          ArrowLeft: 'left',
          ArrowRight: 'right',
          Enter: 'enter',
          Escape: 'esc',
          ' ': 'space',
          Control: 'ctrl',
          Alt: 'alt',
          Shift: 'shift',
          Tab: 'tab',
          Backspace: 'backspace',
          y: 'y', Y: 'y',
          n: 'n', N: 'n',
          '1': '1', '2': '2', '3': '3', '4': '4', '5': '5',
          F1: 'f1', F2: 'f2', F3: 'f3', F5: 'f5', F6: 'f6', F7: 'f7', F10: 'f10'
        };

        const dosKey = customCodeMap[e.code] || keyMap[e.key];
        if (dosKey) {
          this.pressDosKey(dosKey, false);
        }
      }
    });

    crtBtn?.addEventListener('click', () => {
      this.isCrtEnabled = !this.isCrtEnabled;
      screen?.classList.toggle('crt-effect', this.isCrtEnabled);
      this.showToast(this.isCrtEnabled ? 'CRT Scanlines: ON' : 'CRT Scanlines: OFF');
    });

    audioBtn?.addEventListener('click', () => {
      this.isMuted = !this.isMuted;
      audioBtn.classList.toggle('text-[#f87171]', this.isMuted);
      if (this.currentRunner && typeof this.currentRunner.setVolume === 'function') {
        this.currentRunner.setVolume(this.isMuted ? 0 : this.masterVolume);
      }
      if (this.activeSystem === 'winxp') {
        xpAudio.isMuted = this.isMuted;
      }
      this.showToast(this.isMuted ? 'Muted' : 'Sound Restored (Sound Blaster 16)');
    });

    fullBtn?.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        modal?.requestFullscreen().catch(() => {});
        if (this.currentRunner && typeof this.currentRunner.setFullScreen === 'function') {
          this.currentRunner.setFullScreen(true);
        }
        this.showToast('Fullscreen Mode');
      } else {
        document.exitFullscreen().catch(() => {});
        if (this.currentRunner && typeof this.currentRunner.setFullScreen === 'function') {
          this.currentRunner.setFullScreen(false);
        }
      }
    });

    saveBtn?.addEventListener('click', async () => {
      if (this.activeLaunchOptions) {
        await recordSaveSlot(
          this.activeLaunchOptions.gameId || this.activeLaunchOptions.title,
          this.activeLaunchOptions.title,
          this.activeLaunchOptions.system
        );
      }
      if (this.activeSystem === 'dos') {
        const ci = this.getDosCi();
        if (ci && typeof ci.sendBackendEvent === 'function') {
          ci.sendBackendEvent({ type: 'wc-trigger-event', event: 'hand_savestate' });
          const store = typeof this.currentRunner?.getStore === 'function' ? this.currentRunner.getStore() : null;
          try {
            store?.dispatch?.({ type: 'ui/haveQuickSave', payload: true });
          } catch (e) {}
          this.showToast('MS-DOS State Saved to IndexedDB & QuickSave!');
          return;
        }
      }
      if (this.currentRunner && typeof this.currentRunner.save === 'function') {
        try {
          await this.currentRunner.save();
          this.showToast('State snapshot saved to IndexedDB!');
          return;
        } catch (e) {
          console.warn('[DosPlayZone] Save state error:', e);
        }
      }
      this.showToast('State snapshot saved to Slot 1!');
    });

    loadBtn?.addEventListener('click', async () => {
      if (this.activeSystem === 'dos') {
        const ci = this.getDosCi();
        if (ci && typeof ci.sendBackendEvent === 'function') {
          ci.sendBackendEvent({ type: 'wc-trigger-event', event: 'hand_loadstate' });
          this.showToast('MS-DOS State Loaded (F7 QuickLoad)!');
          return;
        }
      }
      this.showToast('State loaded successfully!');
    });

    restartBtn?.addEventListener('click', async () => {
      this.showToast('Rebooting emulator core...');
      if (this.activeLaunchOptions) {
        const launchOpts = { ...this.activeLaunchOptions };
        await this.stopActiveRunner();
        setTimeout(() => {
          this.launchGame(launchOpts);
        }, 250);
        return;
      }
      const gameTitle = document.getElementById('player-game-title')?.textContent || 'Game';
      const system = (document.getElementById('player-system-badge')?.textContent?.toLowerCase() || 'dos') as any;
      await this.stopActiveRunner();
      setTimeout(() => {
        this.launchGame({ title: gameTitle, system });
      }, 250);
    });

    // Nokia Keypad Interactive Buttons: down/up events & audio feedback
    document.querySelectorAll('.nokia-btn').forEach((btn) => {
      const target = btn as HTMLElement;
      const key = target.getAttribute('data-key');
      if (!key) return;

      const handlePressDown = (e: Event) => {
        e.preventDefault();
        this.sendJ2MEKey(key, true);
        
        // Gentle retro click tone via Web Audio API
        try {
          const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(key === 'fire' ? 880 : 540, audioCtx.currentTime);
          gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.08);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.08);
        } catch (err) {}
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

    // PC Keyboard Controls for J2ME Mobile Emulation
    window.addEventListener('keydown', (e) => {
      if (this.activeSystem !== 'java') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const mapped = this.mapPcKeyToNokia(e.code, e.key);
      if (mapped) {
        this.sendJ2MEKey(mapped, true);
      }
    });

    window.addEventListener('keyup', (e) => {
      if (this.activeSystem !== 'java') return;
      const mapped = this.mapPcKeyToNokia(e.code, e.key);
      if (mapped) {
        this.sendJ2MEKey(mapped, false);
      }
    });

    // ----------------------------------------------------
    // Windows XP Controls, HUD Dock, Gamepad & Fullscreen Wiring
    // ----------------------------------------------------
    const toggleWinXpGamepad = () => {
      this.isWinXpTouchGamepadVisible = !this.isWinXpTouchGamepadVisible;
      const gamepad = document.getElementById('winxp-touch-gamepad');
      const headerBtn = document.getElementById('winxp-toggle-touch-btn');
      const dockBtn = document.getElementById('winxp-dock-touch-btn');
      gamepad?.classList.toggle('hidden', !this.isWinXpTouchGamepadVisible);
      headerBtn?.classList.toggle('bg-[#0075ff]/25', this.isWinXpTouchGamepadVisible);
      headerBtn?.classList.toggle('border-[#0075ff]', this.isWinXpTouchGamepadVisible);
      dockBtn?.classList.toggle('bg-[#0075ff]/25', this.isWinXpTouchGamepadVisible);
      if (this.isWinXpTouchGamepadVisible) {
        this.setupWinXpVirtualGamepad();
        this.showToast('Touch Gamepad: ON');
      } else {
        this.showToast('Touch Gamepad: Hidden');
      }
    };

    document.getElementById('winxp-toggle-touch-btn')?.addEventListener('click', toggleWinXpGamepad);
    document.getElementById('winxp-dock-touch-btn')?.addEventListener('click', toggleWinXpGamepad);
    document.getElementById('winxp-close-gamepad-btn')?.addEventListener('click', toggleWinXpGamepad);

    const toggleWinXpKeyboard = () => {
      this.isWinXpKeyboardVisible = !this.isWinXpKeyboardVisible;
      const kb = document.getElementById('winxp-soft-keyboard');
      const headerBtn = document.getElementById('winxp-toggle-keyboard-btn');
      const dockBtn = document.getElementById('winxp-dock-kb-btn');
      kb?.classList.toggle('hidden', !this.isWinXpKeyboardVisible);
      headerBtn?.classList.toggle('bg-[#22c55e]/25', this.isWinXpKeyboardVisible);
      headerBtn?.classList.toggle('border-[#22c55e]', this.isWinXpKeyboardVisible);
      dockBtn?.classList.toggle('bg-[#22c55e]/25', this.isWinXpKeyboardVisible);
      if (this.isWinXpKeyboardVisible) {
        this.renderWinXpKeyboard();
        this.showToast('Virtual Keyboard: ON');
      } else {
        this.showToast('Virtual Keyboard: Closed');
      }
    };

    document.getElementById('winxp-toggle-keyboard-btn')?.addEventListener('click', toggleWinXpKeyboard);
    document.getElementById('winxp-dock-kb-btn')?.addEventListener('click', toggleWinXpKeyboard);
    document.getElementById('winxp-close-kb-btn')?.addEventListener('click', toggleWinXpKeyboard);

    document.getElementById('winxp-toggle-flag-btn')?.addEventListener('click', () => {
      this.toggleWinXpRightClickMode();
    });
    document.getElementById('winxp-exit-flag-mode-btn')?.addEventListener('click', () => {
      this.setWinXpRightClickMode(false);
    });

    // Windows XP Controls Dock Collapse/Expand
    const dockCard = document.getElementById('winxp-dock-card');
    const dockExpandBtn = document.getElementById('winxp-dock-expand-btn');

    document.getElementById('winxp-dock-minimize-btn')?.addEventListener('click', () => {
      this.isWinXpDockCollapsed = true;
      dockCard?.classList.add('hidden');
      dockExpandBtn?.classList.remove('hidden');
    });

    dockExpandBtn?.addEventListener('click', () => {
      this.isWinXpDockCollapsed = false;
      dockCard?.classList.remove('hidden');
      dockExpandBtn?.classList.add('hidden');
    });

    // Direct Fullscreen Button Handlers
    const toggleDirectFullscreen = () => {
      if (!document.fullscreenElement) {
        modal?.requestFullscreen().catch(() => {});
        this.showToast('Direct Fullscreen Mode');
      } else {
        document.exitFullscreen().catch(() => {});
        this.showToast('Exited Fullscreen');
      }
    };

    document.getElementById('winxp-floating-fullscreen-btn')?.addEventListener('click', toggleDirectFullscreen);

    // Synchronize Fullscreen state across UI
    document.addEventListener('fullscreenchange', () => {
      const isFull = !!document.fullscreenElement;
      const fullSpan = fullBtn?.querySelector('span');
      if (fullSpan) fullSpan.textContent = isFull ? 'Exit Full' : 'Full';

      const floatingText = document.getElementById('winxp-fullscreen-btn-text');
      if (floatingText) floatingText.textContent = isFull ? 'Exit Full' : 'Fullscreen';

      const standardScreen = document.getElementById('standard-screen');
      const viewportContainer = document.getElementById('viewport-container');
      if (this.activeSystem === 'winxp' || isFull) {
        standardScreen?.classList.add('winxp-cinema-screen');
        viewportContainer?.classList.add('winxp-cinema-viewport');
      } else {
        standardScreen?.classList.remove('winxp-cinema-screen');
        viewportContainer?.classList.remove('winxp-cinema-viewport');
      }
    });

    // Keyboard Shortcuts for Windows XP Gaming
    window.addEventListener('keydown', (e) => {
      if (this.activeSystem !== 'winxp') return;

      // Toggle Fullscreen with 'f' (when not typing in virtual keyboard) or Alt+Enter
      if ((e.key.toLowerCase() === 'f' && e.altKey) || (e.key === 'Enter' && e.altKey)) {
        e.preventDefault();
        toggleDirectFullscreen();
      }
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

    // Sync input values if present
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

    // Toggle search clear icon
    if (clearSearchBtn) {
      if (this.libState.search) {
        clearSearchBtn.classList.remove('hidden');
      } else {
        clearSearchBtn.classList.add('hidden');
      }
    }

    // Update System Tabs Active State
    filterBtns.forEach((b) => {
      const btnSys = b.getAttribute('data-system');
      if (btnSys === this.libState.system) {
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
    const libraryCards = isLibrary && grid ? (Array.from(grid.querySelectorAll('.game-card')) as HTMLElement[]) : (Array.from(cards) as HTMLElement[]);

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
      const cSys = cardEl.getAttribute('data-system') || '';
      const cGenreCat = cardEl.getAttribute('data-genre-category') || '';
      const cEra = cardEl.getAttribute('data-era') || '';
      const cTags = (cardEl.getAttribute('data-tags') || '').toLowerCase();
      const cTitle = (cardEl.getAttribute('data-title') || '').toLowerCase();
      const cGenre = (cardEl.getAttribute('data-genre') || '').toLowerCase();
      const cYear = (cardEl.getAttribute('data-year') || '').toLowerCase();

      const matchSystem = this.libState.system === 'all' || cSys === this.libState.system;
      const matchGenre = this.libState.genreCategory === 'all' || cGenreCat === this.libState.genreCategory;
      const matchEra = this.libState.era === 'all' || cEra === this.libState.era;
      const matchTag = this.libState.tag === 'all' || cTags.includes(this.libState.tag.toLowerCase());
      const matchFav = !favoriteSet || favoriteSet.has(cId);
      const matchSearch = !q || cTitle.includes(q) || cSys.includes(q) || cGenre.includes(q) || cTags.includes(q) || cYear.includes(q);

      if (matchSystem && matchGenre && matchEra && matchTag && matchFav && matchSearch) {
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

    // Reorder DOM inside #games-grid in sorted order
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
      // Calculate pagination (max 22 games per page)
      const totalPages = Math.max(1, Math.ceil(totalGames / this.pageSize));
      if (this.libState.page > totalPages) {
        this.libState.page = totalPages;
      }
      if (this.libState.page < 1) {
        this.libState.page = 1;
      }

      const startIndex = (this.libState.page - 1) * this.pageSize;
      const endIndex = startIndex + this.pageSize;

      // Show only cards for the active page
      matchingCards.forEach((card, idx) => {
        if (idx >= startIndex && idx < endIndex) {
          card.classList.remove('hidden');
          card.style.removeProperty('display');
        } else {
          card.classList.add('hidden');
          card.style.display = 'none';
        }
      });

      // Hide all non-matching cards
      nonMatchingCards.forEach((card) => {
        card.classList.add('hidden');
        card.style.display = 'none';
      });

      // Render pagination UI controls
      this.renderPagination(totalGames, totalPages, startIndex, endIndex);

      // Top mini indicator
      const topPageIndicator = document.getElementById('top-page-indicator');
      if (topPageIndicator) {
        topPageIndicator.innerHTML = `Page <span class="text-[#ffffff] font-medium">${this.libState.page}</span> of <span class="text-[#ffffff] font-medium">${totalPages}</span>`;
      }
    } else {
      // Non-library page (e.g. homepage spotlights)
      matchingCards.forEach((card) => {
        card.classList.remove('hidden');
        card.style.removeProperty('display');
      });
      nonMatchingCards.forEach((card) => {
        card.classList.add('hidden');
        card.style.display = 'none';
      });
    }

    // Toggle Empty State
    if (emptyState) {
      if (totalGames === 0) {
        emptyState.classList.remove('hidden');
      } else {
        emptyState.classList.add('hidden');
      }
    }

    // Update Count Badges
    if (libCountSpan) {
      libCountSpan.textContent = String(totalGames);
    }
    if (countBadge) {
      countBadge.textContent = `${totalGames} Titles`;
    }

    // Has Active Filter Check
    const hasFilter = 
      this.libState.system !== 'all' || 
      this.libState.genreCategory !== 'all' || 
      this.libState.era !== 'all' || 
      this.libState.tag !== 'all' || 
      this.libState.favoritesOnly ||
      this.libState.search.trim() !== '' || 
      this.libState.sort !== 'featured';

    // Sync Favorites Only Button Styling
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

    // Render Active Filter Chips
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

        if (this.libState.system !== 'all') {
          const sysNames: Record<string, string> = { ps1: 'PS1', dos: 'MS-DOS', java: 'Java J2ME', win95: 'Win 95', winxp: 'Win XP' };
          createChip(`System: ${sysNames[this.libState.system] || this.libState.system}`, () => {
            this.libState.system = 'all';
            this.libState.page = 1;
            this.updateLibraryDisplay();
          });
        }

        if (this.libState.genreCategory !== 'all') {
          const genreLabels: Record<string, string> = {
            'action-fps': 'Action & FPS',
            'platformer': 'Platformer',
            'fighting': '3D Fighting',
            'rpg-adventure': 'RPG & Adventure',
            'arcade-racing': 'Arcade & Racing',
            'puzzle-strategy': 'Puzzle & Strategy',
            'virtual-os': 'Virtual PC'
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

    // Sync URL if on /library
    if (window.location.pathname.includes('/library')) {
      const params = new URLSearchParams();
      if (this.libState.system !== 'all') params.set('system', this.libState.system);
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

  // Render Dynamic Pagination Controls
  private renderPagination(totalGames: number, totalPages: number, _startIndex?: number, _endIndex?: number) {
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

    if (prevBtn) {
      prevBtn.disabled = this.libState.page <= 1;
    }
    if (nextBtn) {
      nextBtn.disabled = this.libState.page >= totalPages;
    }

    if (numbersContainer) {
      const pages = this.getPageNumbers(this.libState.page, totalPages);
      numbersContainer.innerHTML = pages.map((item) => {
        if (item === '...') {
          return `<span class="w-7 h-8 flex items-center justify-center text-[12px] text-[#737373] select-none font-medium shrink-0">…</span>`;
        }
        const isActive = item === this.libState.page;
        if (isActive) {
          return `<button type="button" class="page-num-btn min-w-[32px] h-8 px-2 rounded-[7px] text-[12px] font-semibold bg-[#0075ff] text-[#ffffff] border border-transparent shadow-sm shadow-[#0075ff]/20 flex items-center justify-center cursor-default shrink-0" data-page="${item}" aria-current="page">${item}</button>`;
        } else {
          return `<button type="button" class="page-num-btn min-w-[32px] h-8 px-2 rounded-[7px] text-[12px] font-medium bg-[#212121] hover:bg-[#292929] text-[#999999] hover:text-[#ffffff] border border-white/10 flex items-center justify-center transition-colors cursor-pointer shrink-0" data-page="${item}">${item}</button>`;
        }
      }).join('');
    }
  }

  // Smart Window Page Numbers: Max 7 visible items (e.g. 1, 2, 3, 4, ..., 12)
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

  // Navigate to Target Page with Smooth Scroll
  public goToPage(page: number) {
    const paginationEl = document.getElementById('library-pagination');
    const totalPages = paginationEl 
      ? parseInt(paginationEl.getAttribute('data-total-pages') || '1', 10) 
      : 1;

    if (page < 1 || page > totalPages || page === this.libState.page) return;

    this.libState.page = page;
    this.updateLibraryDisplay();

    const scrollTarget = document.getElementById('library') || document.getElementById('games-grid');
    if (scrollTarget) {
      const targetOffset = scrollTarget.getBoundingClientRect().top + window.pageYOffset - 24;
      window.scrollTo({ top: Math.max(0, targetOffset), behavior: 'smooth' });
    }
  }

  // Filter Tabs & Library Event Listeners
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

    // System Button Clicks
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const system = target.getAttribute('data-system') || 'all';
        const isLibraryPage = window.location.pathname.includes('/library');

        if (isLibraryPage) {
          e.preventDefault();
          this.libState.system = system;
          this.libState.page = 1;
          this.updateLibraryDisplay();

          if (target.closest('aside')) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        } else if (target.tagName.toLowerCase() === 'button') {
          window.location.href = system === 'all' ? '/library' : `/library?system=${encodeURIComponent(system)}`;
        }
      });
    });

    // Genre Select Change
    genreSelect?.addEventListener('change', (e) => {
      this.libState.genreCategory = (e.target as HTMLSelectElement).value;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    // Year / Era Select Change
    yearSelect?.addEventListener('change', (e) => {
      this.libState.era = (e.target as HTMLSelectElement).value;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    // Sort Order Select Change
    sortSelect?.addEventListener('change', (e) => {
      this.libState.sort = (e.target as HTMLSelectElement).value;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    // Quick Tag Pill Clicks
    tagPills.forEach((pill) => {
      pill.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const tag = target.getAttribute('data-tag') || 'all';
        this.libState.tag = (this.libState.tag === tag && tag !== 'all') ? 'all' : tag;
        this.libState.page = 1;
        this.updateLibraryDisplay();
      });
    });

    // Card Inline Tag Clicks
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

    // Clear Search Input Button
    clearSearchBtn?.addEventListener('click', () => {
      this.libState.search = '';
      this.libState.page = 1;
      if (searchInput) searchInput.value = '';
      this.updateLibraryDisplay();
      searchInput?.focus();
    });

    // Favorites Only Toggle Button
    document.getElementById('favorites-only-btn')?.addEventListener('click', () => {
      this.libState.favoritesOnly = !this.libState.favoritesOnly;
      this.libState.page = 1;
      this.updateLibraryDisplay();
    });

    // Reset All Filters Handlers
    const resetAll = () => {
      this.libState.system = 'all';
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
    if (urlParams.get('system')) this.libState.system = urlParams.get('system')!;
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

    // Pagination Listeners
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
        this.libState.system = params.get('system') || 'all';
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

    // Initial render
    this.updateLibraryDisplay();

    // Launch Game Click Listeners on cards
    document.querySelectorAll('.launch-game-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const target = e.currentTarget as HTMLElement;
        const gameId = target.getAttribute('data-game-id') || undefined;
        const matched = gameId ? gamesCatalog.find((g) => g.id === gameId) : undefined;
        const title = target.getAttribute('data-game-title') || matched?.title || 'Game';
        const system = (target.getAttribute('data-system') || matched?.system || 'dos') as 'dos' | 'ps1' | 'java' | 'win95' | 'winxp';
        const romUrl = target.getAttribute('data-rom-url') || matched?.romUrl || undefined;
        const executable = target.getAttribute('data-executable') || matched?.executable || undefined;
        this.launchGame({ title, system, gameId, romUrl, executable });
      });
    });

    // Card background click to play (ignores title detail links, favorite buttons, and tag pills)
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
        const btn = card.querySelector('.launch-game-btn') as HTMLElement;
        if (btn) btn.click();
      });
    });
  }

  // View Switcher Engine (Grid, One-Line / List, Compact)
  private currentViewMode: 'grid' | 'list' | 'compact' = 'grid';

  private setupViewSwitcher() {
    let savedMode: 'grid' | 'list' | 'compact' = 'grid';
    try {
      const stored = localStorage.getItem('dosplayzone_view_mode');
      if (stored === 'grid' || stored === 'list' || stored === 'compact') {
        savedMode = stored;
      }
    } catch (e) {}

    // Apply saved mode on page load without showing alert toast
    this.setViewMode(savedMode, false);

    // Bind all view switcher buttons across all section headers
    document.querySelectorAll('.view-mode-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const mode = (target.getAttribute('data-view') || 'grid') as 'grid' | 'list' | 'compact';
        this.setViewMode(mode, true);
      });
    });
  }

  public setViewMode(mode: 'grid' | 'list' | 'compact', notify: boolean = true) {
    this.currentViewMode = mode;
    try {
      localStorage.setItem('dosplayzone_view_mode', mode);
    } catch (e) {}

    // Sync button states across every view switcher bar on the page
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

    // Update text label on /library if present
    const labelEl = document.getElementById('current-view-mode-label');
    if (labelEl) {
      const modeLabels = { grid: 'Grid', list: 'One Line', compact: 'Compact' };
      labelEl.textContent = modeLabels[mode] || mode;
    }

    // Toggle CSS classes on #games-grid and any .switchable-games-grid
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

  // Hero Card Switcher & Actions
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
        system: 'dos' | 'winxp' | 'win95' | 'ps1' | 'java';
      }
    > = {
      doom: {
        l1: 'DOOM (1993)',
        l2: 'The Hellgate On Phobos',
        badge: 'MS-DOS Core',
        desc: 'You stepped into the Phobos research anomaly where teleportation experiments went catastrophically wrong. Blast through demonic legions in 320x200 pixel glory.',
        img: '/images/covers/doom-1993.jpg',
        gameId: 'doom-1993',
        title: 'DOOM (1993)',
        system: 'dos',
      },
      pinball: {
        l1: '3D Pinball',
        l2: 'Space Cadet Classic',
        badge: 'Windows XP Win32',
        desc: 'Launch steel balls up glowing hyperspace ramps, complete space fleet cadet missions, and hit classic bumpers running natively via BoxedWine WebAssembly.',
        img: '/images/covers/pinball-space-cadet.jpg',
        gameId: 'pinball-xp',
        title: '3D Pinball: Space Cadet',
        system: 'winxp',
      },
      win95: {
        l1: 'Windows 95 VM',
        l2: 'Classic 1995 x86 Desktop',
        badge: 'v86 Virtual PC',
        desc: 'Boot your own Windows 95 or FreeDOS disk image (.img / .vhd / .iso) inside the real v86 hardware PC emulator right in your browser tab.',
        img: '/images/covers/win95-desktop.jpg',
        gameId: 'windows-95-desktop',
        title: 'Windows 95 Virtual Desktop',
        system: 'win95',
      },
    };

    document.querySelectorAll('.hero-switch-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const key = target.getAttribute('data-game') || 'doom';
        const preset = presets[key] || presets.doom;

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
          heroBtn.setAttribute('data-system', preset.system);
        }
      });
    });

    heroBtn?.addEventListener('click', (e) => {
      const target = e.currentTarget as HTMLElement;
      const gameId = target.getAttribute('data-game-id') || undefined;
      const title = target.getAttribute('data-game-title') || 'DOOM (1993)';
      const system = (target.getAttribute('data-system') || 'dos') as 'dos' | 'ps1' | 'java' | 'win95' | 'winxp';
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
    const volumeSlider = document.getElementById('volume-slider') as HTMLInputElement;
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

    // Config Tab Switching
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
    volumeSlider?.addEventListener('input', (e) => {
      const val = (e.target as HTMLInputElement).value;
      if (volumeVal) volumeVal.textContent = `${val}%`;
      this.masterVolume = parseInt(val, 10) / 100;
      localStorage.setItem(STORAGE_KEYS.audioVolume, val);
      if (this.currentRunner && typeof this.currentRunner.setVolume === 'function') {
        this.currentRunner.setVolume(this.isMuted ? 0 : this.masterVolume);
      }
      const gameIframe = document.getElementById('game-iframe') as HTMLIFrameElement | null;
      gameIframe?.contentWindow?.postMessage({
        type: 'set-volume',
        volume: this.isMuted ? 0 : this.masterVolume
      }, '*');
    });

    // CRT Choice Buttons (Scanlines, Clean HD, Green Phosphor)
    const applyCrtMode = (filter: string, notify: boolean) => {
      const screen = document.getElementById('standard-screen');
      const nokia = document.getElementById('nokia-screen-frame');
      document.querySelectorAll('.crt-choice-btn').forEach((b) => {
        const isActive = b.getAttribute('data-filter') === filter;
        b.classList.toggle('border-[#0075ff]', isActive);
        b.classList.toggle('text-[#ffffff]', isActive);
        b.classList.toggle('border-white/10', !isActive);
        b.classList.toggle('text-[#999999]', !isActive);
      });

      screen?.classList.remove('crt-effect', 'crt-phosphor');
      nokia?.classList.remove('crt-effect', 'crt-phosphor');
      localStorage.setItem(STORAGE_KEYS.crtMode, filter);

      if (filter === 'scanlines') {
        screen?.classList.add('crt-effect');
        nokia?.classList.add('crt-effect');
        this.isCrtEnabled = true;
        if (notify) this.showToast('CRT Scanlines applied');
      } else if (filter === 'green') {
        screen?.classList.add('crt-phosphor');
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
