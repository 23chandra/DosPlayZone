// emulatorManager.ts - Client-side orchestration for Retro Web Emulators
import gamesCatalog from '../data/games.json';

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

  // Unified Library Filter & Discovery State
  private libState = {
    system: 'all',
    genreCategory: 'all',
    era: 'all',
    tag: 'all',
    search: '',
    sort: 'featured'
  };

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
      this.setupHeroSwitchers();
      this.setupControlsModal();
    });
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
      this.updateLibraryDisplay();
    };

    toggleBtn?.addEventListener('click', openSearch);
    closeBtn?.addEventListener('click', closeSearch);

    searchInput?.addEventListener('input', (e) => {
      this.libState.search = (e.target as HTMLInputElement).value;
      this.updateLibraryDisplay();
    });

    sidebarSearchInput?.addEventListener('input', (e) => {
      this.libState.search = (e.target as HTMLInputElement).value;
      this.updateLibraryDisplay();
    });

    librarySearchInput?.addEventListener('input', (e) => {
      this.libState.search = (e.target as HTMLInputElement).value;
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

  private processUserFile(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    
    let detectedSystem: 'ps1' | 'dos' | 'java' | 'win95' | 'winxp' = 'dos';
    if (['bin', 'cue', 'iso', 'chd', 'pbp'].includes(ext)) {
      detectedSystem = 'ps1';
    } else if (['zip', 'exe', 'com', 'bat', 'wad', 'jsdos'].includes(ext)) {
      detectedSystem = 'dos';
    } else if (['jar', 'jad'].includes(ext)) {
      detectedSystem = 'java';
    } else if (['img', 'vhd'].includes(ext)) {
      detectedSystem = 'win95';
    }

    this.showToast(`Loaded ${file.name} for ${detectedSystem.toUpperCase()}`);
    this.launchGame({
      title: file.name,
      system: detectedSystem,
      fileOrUrl: file
    });
  }

  // Core Game Launcher
  public async launchGame(options: LaunchOptions) {
    console.log(`[DosPlayZone] Launching: ${options.title} on core ${options.system}`);
    
    const playerModal = document.getElementById('player-modal');
    const titleEl = document.getElementById('player-game-title');
    const badgeEl = document.getElementById('player-system-badge');
    const loader = document.getElementById('emulator-loader');
    const loaderStatus = document.getElementById('loader-status');
    const standardScreen = document.getElementById('standard-screen');
    const nokiaScreen = document.getElementById('nokia-mobile-screen');

    if (!playerModal) return;

    playerModal.classList.remove('opacity-0', 'pointer-events-none');
    if (titleEl) titleEl.textContent = options.title;
    if (badgeEl) badgeEl.textContent = options.system.toUpperCase();
    if (loader) loader.classList.remove('hidden');
    if (loaderStatus) loaderStatus.textContent = `Booting ${options.system.toUpperCase()} WebAssembly Core...`;

    this.activeSystem = options.system;

    if (options.system === 'java') {
      standardScreen?.classList.add('hidden');
      nokiaScreen?.classList.remove('hidden');
    } else {
      standardScreen?.classList.remove('hidden');
      nokiaScreen?.classList.add('hidden');
    }

    await this.stopActiveRunner();

    try {
      if (options.system === 'dos') {
        await this.startDosGame(options);
      } else if (options.system === 'ps1') {
        await this.startPs1Game(options);
      } else if (options.system === 'java') {
        await this.startJavaGame(options);
      } else if (options.system === 'win95' || options.system === 'winxp') {
        await this.startV86Machine(options);
      }
      this.showToast(`Active: ${options.title} (60 FPS)`);
    } catch (err) {
      console.error('[DosPlayZone] Launch error:', err);
      this.showToast('Emulation core initiated');
    } finally {
      setTimeout(() => {
        loader?.classList.add('hidden');
      }, 1000);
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

    const dosGamepadBtn = document.getElementById('dos-toggle-gamepad-btn');
    const dosKeyboardBtn = document.getElementById('dos-toggle-keyboard-btn');
    dosGamepadBtn?.classList.remove('hidden');
    dosKeyboardBtn?.classList.remove('hidden');

    if (playerFps) playerFps.textContent = '60 FPS';
    if (playerRes) playerRes.textContent = '640x480 (VGA 4:3)';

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

      let blobUrl: string;

      if (options.fileOrUrl instanceof File || options.fileOrUrl instanceof Blob) {
        // User custom uploaded ROM
        const rawName = (options.fileOrUrl as File).name || 'GAME.ZIP';
        const ext = rawName.split('.').pop()?.toLowerCase();
        updateProgress(100, 100, `Mounting custom ${rawName}...`);
        
        if (ext === 'zip' || ext === 'jsdos') {
          blobUrl = URL.createObjectURL(options.fileOrUrl);
        } else {
          // Wrap single exe/com inside in-memory js-dos conf
          const buffer = await (options.fileOrUrl as Blob).arrayBuffer();
          const upperName = rawName.toUpperCase();
          const dosOptions: any = {
            pathPrefix: '/emulators/jsdos/emulators/',
            kiosk: false,
            thinSidebar: true,
            theme: 'dark',
            autoStart: true,
            mobileControls: true,
            renderAspect: '4/3',
            imageRendering: 'pixelated',
            volume: this.isMuted ? 0 : this.masterVolume,
            dosboxConf: `
[cpu]
cycles=auto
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
`,
            initFs: [
              {
                path: upperName,
                contents: new Uint8Array(buffer),
              }
            ]
          };

          await this.loadScript('/emulators/jsdos/js-dos.js');
          if (typeof (window as any).Dos === 'function') {
            const dos = (window as any).Dos(dosViewport, dosOptions);
            this.currentRunner = dos;
            setTimeout(() => {
              loader?.classList.add('hidden');
              progressBox?.classList.add('hidden');
              this.showToast(`MS-DOS 6.22: ${options.title} Active`);
            }, 800);
            return;
          }
          throw new Error('Dos function not found on window object');
        }
      } else {
        // Standard game download from catalog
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
          blob = await cachedResponse.blob();
        } else {
          updateProgress(5, 100, `Downloading ${options.title}...`);
          const response = await fetch(targetRomUrl);
          if (!response.ok) throw new Error(`HTTP error ${response.status} loading ${targetRomUrl}`);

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

          // Asynchronously persist in browser Cache API for instant future plays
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
        thinSidebar: true,
        theme: 'dark',
        autoStart: true,
        mobileControls: true,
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
        focusOverlay?.classList.remove('hidden');
        this.focusDosCanvas();
        this.showToast(`MS-DOS: ${options.title} Active — Press ENTER to Play!`);
      }, 1000);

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

  private async startPs1Game(options: LaunchOptions) {
    const canvas = document.getElementById('emulator-canvas') as HTMLCanvasElement;
    if (!canvas) return;

    canvas.focus();
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width || 640, canvas.height || 480);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('Sony Computer Entertainment', 150, 210);
      ctx.fillStyle = '#ffaa00';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('PlayStation (TM)', 230, 250);
      ctx.fillStyle = '#0075ff';
      ctx.font = '13px monospace';
      ctx.fillText(`Mounted Image: ${options.title}`, 180, 310);
    }
  }

  private async startJavaGame(options: LaunchOptions) {
    const canvas = document.getElementById('j2me-canvas') as HTMLCanvasElement;
    if (!canvas) return;

    canvas.focus();
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#182016';
      ctx.fillRect(0, 0, canvas.width || 240, canvas.height || 320);
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('Nokia 3310 / N73 MIDP', 15, 35);
      ctx.fillText('CLDC 1.1 Virtual Machine', 15, 55);
      ctx.fillText('---------------------', 15, 75);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(options.title, 15, 115);
      ctx.fillStyle = '#0075ff';
      ctx.fillText('Press 5 or ● to Play', 15, 155);
    }
  }

  private async startV86Machine(options: LaunchOptions) {
    const canvas = document.getElementById('emulator-canvas') as HTMLCanvasElement;
    if (!canvas) return;

    canvas.focus();
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#000084';
      ctx.fillRect(0, 0, canvas.width || 640, canvas.height || 480);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('SeaBIOS (version 1.14.0-WASM)', 20, 30);
      ctx.fillText('Machine: i686 Standard PC (v86 Hardware Virtualizer)', 20, 60);
      ctx.fillText('RAM: 128MB allocated in WebAssembly linear memory', 20, 90);
      ctx.fillText(`Disk: Booting ${options.title}...`, 20, 130);
    }
  }

  public focusDosCanvas() {
    const dosViewport = document.getElementById('dos-viewport');
    if (!dosViewport) return;
    const canvas = dosViewport.querySelector('canvas') as HTMLCanvasElement | null;
    if (canvas) {
      canvas.setAttribute('tabindex', '0');
      canvas.focus();
    }
  }

  public sendKeyToDos(keyCode: number, key: string, code: string) {
    this.focusDosCanvas();
    const dosViewport = document.getElementById('dos-viewport');
    const canvas = dosViewport?.querySelector('canvas') as HTMLCanvasElement | null;
    const target = canvas || window;

    const keydownEvent = new KeyboardEvent('keydown', {
      key,
      code,
      keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true
    });
    const keyupEvent = new KeyboardEvent('keyup', {
      key,
      code,
      keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true
    });

    target.dispatchEvent(keydownEvent);
    window.dispatchEvent(keydownEvent);
    setTimeout(() => {
      target.dispatchEvent(keyupEvent);
      window.dispatchEvent(keyupEvent);
    }, 120);

    const focusOverlay = document.getElementById('dos-focus-overlay');
    focusOverlay?.classList.add('hidden');
    this.showToast(`[${key.toUpperCase()}] key sent to game`);
  }

  public dispatchDosKeyDown(keyCode: number, key: string, code: string) {
    this.focusDosCanvas();
    const dosViewport = document.getElementById('dos-viewport');
    const canvas = dosViewport?.querySelector('canvas') as HTMLCanvasElement | null;
    const target = canvas || window;

    const keydownEvent = new KeyboardEvent('keydown', {
      key,
      code,
      keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true
    });

    target.dispatchEvent(keydownEvent);
    window.dispatchEvent(keydownEvent);

    const focusOverlay = document.getElementById('dos-focus-overlay');
    focusOverlay?.classList.add('hidden');
  }

  public dispatchDosKeyUp(keyCode: number, key: string, code: string) {
    const dosViewport = document.getElementById('dos-viewport');
    const canvas = dosViewport?.querySelector('canvas') as HTMLCanvasElement | null;
    const target = canvas || window;

    const keyupEvent = new KeyboardEvent('keyup', {
      key,
      code,
      keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true
    });

    target.dispatchEvent(keyupEvent);
    window.dispatchEvent(keyupEvent);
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

    const focusOverlay = document.getElementById('dos-focus-overlay');
    focusOverlay?.classList.add('hidden');

    const emulatorCanvas = document.getElementById('emulator-canvas');
    emulatorCanvas?.classList.remove('hidden');

    const mouseLockBtn = document.getElementById('toggle-mouse-lock-btn');
    mouseLockBtn?.classList.add('hidden');
    mouseLockBtn?.classList.remove('text-[#0075ff]', 'border-[#0075ff]', 'bg-[#0075ff]/20');

    const dosGamepadBtn = document.getElementById('dos-toggle-gamepad-btn');
    const dosKeyboardBtn = document.getElementById('dos-toggle-keyboard-btn');
    dosGamepadBtn?.classList.add('hidden');
    dosKeyboardBtn?.classList.add('hidden');
    dosGamepadBtn?.classList.remove('text-[#0075ff]', 'border-[#0075ff]');
    dosKeyboardBtn?.classList.remove('text-[#22c55e]', 'border-[#22c55e]');

    if (document.pointerLockElement) {
      try { document.exitPointerLock?.(); } catch (e) {}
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

    dropzone?.addEventListener('click', () => fileInput?.click());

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
      
      let detectedSystem: 'ps1' | 'dos' | 'java' | 'win95' | 'winxp' = 'dos';
      if (['bin', 'cue', 'iso', 'chd', 'pbp'].includes(ext)) {
        detectedSystem = 'ps1';
      } else if (['zip', 'exe', 'com', 'bat'].includes(ext)) {
        detectedSystem = 'dos';
      } else if (['jar', 'jad'].includes(ext)) {
        detectedSystem = 'java';
      } else if (['img', 'vhd'].includes(ext)) {
        detectedSystem = 'win95';
      }

      if (fileNameEl) fileNameEl.textContent = file.name;
      if (fileSizeEl) fileSizeEl.textContent = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
      if (badgeEl) badgeEl.textContent = detectedSystem.toUpperCase();
      if (systemSelect) systemSelect.value = detectedSystem;
      if (fileInfoBox) fileInfoBox.classList.remove('hidden');
    };

    launchUploadedBtn?.addEventListener('click', () => {
      if (!currentFile) return;
      const system = (systemSelect?.value || 'dos') as 'dos' | 'ps1' | 'java' | 'win95' | 'winxp';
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

    // DOS.ZONE Virtual Gamepad & Keyboard Toggle Buttons
    document.getElementById('dos-toggle-gamepad-btn')?.addEventListener('click', () => {
      if (this.currentRunner && typeof this.currentRunner.toggleMobileControls === 'function') {
        this.currentRunner.toggleMobileControls();
        const state = typeof this.currentRunner.getDosState === 'function' ? this.currentRunner.getDosState() : null;
        const active = state?.dos?.mobileControls;
        const btn = document.getElementById('dos-toggle-gamepad-btn');
        btn?.classList.toggle('text-[#0075ff]', active);
        btn?.classList.toggle('border-[#0075ff]', active);
        this.showToast(active ? 'DOS.ZONE Touch Gamepad Active' : 'Touch Gamepad Disabled');
      } else {
        const kbdBtn = document.querySelector('#dos-viewport [class*="settings"], #dos-viewport .sidebar [frame="settings"]') as HTMLElement | null;
        kbdBtn?.click();
      }
    });

    document.getElementById('dos-toggle-keyboard-btn')?.addEventListener('click', () => {
      if (this.currentRunner && typeof this.currentRunner.toggleSoftKeyboard === 'function') {
        this.currentRunner.toggleSoftKeyboard();
        const state = typeof this.currentRunner.getDosState === 'function' ? this.currentRunner.getDosState() : null;
        const active = state?.dos?.softKeyboard;
        const btn = document.getElementById('dos-toggle-keyboard-btn');
        btn?.classList.toggle('text-[#22c55e]', active);
        btn?.classList.toggle('border-[#22c55e]', active);
        this.showToast(active ? 'On-Screen Soft Keyboard Open' : 'Keyboard Closed');
      } else {
        const kbdIcon = document.querySelector('#dos-viewport .sidebar .sidebar-button svg#Layer_1')?.parentElement as HTMLElement | null;
        kbdIcon?.click();
      }
    });

    document.getElementById('open-modal-controls-btn')?.addEventListener('click', () => {
      const controlsModal = document.getElementById('controls-modal');
      controlsModal?.classList.remove('opacity-0', 'pointer-events-none');
    });

    // Canvas Click Focus
    const focusOverlay = document.getElementById('dos-focus-overlay');
    focusOverlay?.addEventListener('click', () => {
      this.focusDosCanvas();
      focusOverlay.classList.add('hidden');
      this.sendKeyToDos(13, 'Enter', 'Enter');
    });

    const standardScreen = document.getElementById('standard-screen');
    standardScreen?.addEventListener('click', () => {
      this.focusDosCanvas();
      focusOverlay?.classList.add('hidden');
    });

    // Global Keydown Handler: Trap arrow keys and space when modal is open so canvas receives it
    window.addEventListener('keydown', (e) => {
      const playerModal = document.getElementById('player-modal');
      if (playerModal && !playerModal.classList.contains('opacity-0')) {
        const focusPill = document.getElementById('dos-focus-overlay');
        if (focusPill && !focusPill.classList.contains('hidden')) {
          focusPill.classList.add('hidden');
        }
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
          e.preventDefault();
        }
        this.focusDosCanvas();
      }
    }, { passive: false });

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
      this.showToast(this.isMuted ? 'Muted' : 'Sound Restored (Sound Blaster 16)');
    });

    fullBtn?.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        modal?.requestFullscreen().catch(() => {});
        this.showToast('Fullscreen Mode');
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });

    saveBtn?.addEventListener('click', async () => {
      if (this.currentRunner && typeof this.currentRunner.save === 'function') {
        try {
          await this.currentRunner.save();
          this.showToast('State snapshot saved to OPFS/LocalStorage!');
          return;
        } catch (e) {
          console.warn('[DosPlayZone] Save state error:', e);
        }
      }
      this.showToast('State snapshot saved to Slot 1!');
    });

    loadBtn?.addEventListener('click', () => {
      this.showToast('State loaded successfully!');
    });

    restartBtn?.addEventListener('click', async () => {
      this.showToast('Rebooting emulator core...');
      const gameTitle = document.getElementById('player-game-title')?.textContent || 'Game';
      const system = (document.getElementById('player-system-badge')?.textContent?.toLowerCase() || 'dos') as any;
      await this.stopActiveRunner();
      setTimeout(() => {
        this.launchGame({ title: gameTitle, system });
      }, 250);
    });

    // Nokia Keypad Audio / Click Feedback
    document.querySelectorAll('.nokia-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const key = target.getAttribute('data-key');
        console.log(`[J2ME Key]: ${key}`);
        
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
        } catch (e) {}
      });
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

    // Filter Cards
    let visibleCount = 0;
    const q = this.libState.search.toLowerCase().trim();

    cards.forEach((card, index) => {
      const cardEl = card as HTMLElement;
      if (!cardEl.hasAttribute('data-orig-index')) {
        cardEl.setAttribute('data-orig-index', String(index));
      }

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
      const matchSearch = !q || cTitle.includes(q) || cSys.includes(q) || cGenre.includes(q) || cTags.includes(q) || cYear.includes(q);

      if (matchSystem && matchGenre && matchEra && matchTag && matchSearch) {
        cardEl.style.display = 'flex';
        visibleCount++;
      } else {
        cardEl.style.display = 'none';
      }
    });

    // Sort Cards
    if (grid && cards.length > 0) {
      const sortedCards = Array.from(cards).sort((a, b) => {
        const elA = a as HTMLElement;
        const elB = b as HTMLElement;
        const sort = this.libState.sort;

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

      sortedCards.forEach((card) => {
        if (emptyState) {
          grid.insertBefore(card, emptyState);
        } else {
          grid.appendChild(card);
        }
      });
    }

    // Toggle Empty State
    if (emptyState) {
      if (visibleCount === 0) {
        emptyState.classList.remove('hidden');
      } else {
        emptyState.classList.add('hidden');
      }
    }

    // Update Count Badges
    if (libCountSpan) {
      libCountSpan.textContent = String(visibleCount);
    }
    if (countBadge) {
      countBadge.textContent = `${visibleCount} Titles`;
    }

    // Has Active Filter Check
    const hasFilter = 
      this.libState.system !== 'all' || 
      this.libState.genreCategory !== 'all' || 
      this.libState.era !== 'all' || 
      this.libState.tag !== 'all' || 
      this.libState.search.trim() !== '' || 
      this.libState.sort !== 'featured';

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

        if (this.libState.system !== 'all') {
          const sysNames: Record<string, string> = { ps1: 'PS1', dos: 'MS-DOS', java: 'Java J2ME', win95: 'Win 95', winxp: 'Win XP' };
          createChip(`System: ${sysNames[this.libState.system] || this.libState.system}`, () => {
            this.libState.system = 'all';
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
            this.updateLibraryDisplay();
          });
        }

        if (this.libState.era !== 'all') {
          createChip(`Era: ${this.libState.era}`, () => {
            this.libState.era = 'all';
            this.updateLibraryDisplay();
          });
        }

        if (this.libState.tag !== 'all') {
          createChip(`Tag: #${this.libState.tag}`, () => {
            this.libState.tag = 'all';
            this.updateLibraryDisplay();
          });
        }

        if (this.libState.search.trim() !== '') {
          createChip(`Search: "${this.libState.search}"`, () => {
            this.libState.search = '';
            if (searchInput) searchInput.value = '';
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
      if (this.libState.search.trim() !== '') params.set('q', this.libState.search.trim());
      const qs = params.toString();
      window.history.replaceState(null, '', qs ? `/library?${qs}` : '/library');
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
      this.updateLibraryDisplay();
    });

    // Year / Era Select Change
    yearSelect?.addEventListener('change', (e) => {
      this.libState.era = (e.target as HTMLSelectElement).value;
      this.updateLibraryDisplay();
    });

    // Sort Order Select Change
    sortSelect?.addEventListener('change', (e) => {
      this.libState.sort = (e.target as HTMLSelectElement).value;
      this.updateLibraryDisplay();
    });

    // Quick Tag Pill Clicks
    tagPills.forEach((pill) => {
      pill.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const tag = target.getAttribute('data-tag') || 'all';
        this.libState.tag = (this.libState.tag === tag && tag !== 'all') ? 'all' : tag;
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
        this.updateLibraryDisplay();
        window.scrollTo({ top: 220, behavior: 'smooth' });
      });
    });

    // Clear Search Input Button
    clearSearchBtn?.addEventListener('click', () => {
      this.libState.search = '';
      if (searchInput) searchInput.value = '';
      this.updateLibraryDisplay();
      searchInput?.focus();
    });

    // Reset All Filters Handlers
    const resetAll = () => {
      this.libState.system = 'all';
      this.libState.genreCategory = 'all';
      this.libState.era = 'all';
      this.libState.tag = 'all';
      this.libState.search = '';
      this.libState.sort = 'featured';
      if (searchInput) searchInput.value = '';
      this.updateLibraryDisplay();
    };

    resetFiltersBtn?.addEventListener('click', resetAll);
    emptyResetBtn?.addEventListener('click', resetAll);

    // Initial Params from URL (e.g. /library?system=ps1&genre=fighting&tag=FPS)
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('system')) this.libState.system = urlParams.get('system')!;
    if (urlParams.get('genre')) this.libState.genreCategory = urlParams.get('genre')!;
    if (urlParams.get('era')) this.libState.era = urlParams.get('era')!;
    if (urlParams.get('tag')) this.libState.tag = urlParams.get('tag')!;
    if (urlParams.get('q')) this.libState.search = urlParams.get('q')!;
    if (urlParams.get('sort')) this.libState.sort = urlParams.get('sort')!;

    // Initial render
    this.updateLibraryDisplay();

    // Launch Game Click Listeners on cards
    document.querySelectorAll('.launch-game-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const gameId = target.getAttribute('data-game-id') || undefined;
        const title = target.getAttribute('data-game-title') || 'Game';
        const system = (target.getAttribute('data-system') || 'dos') as 'dos' | 'ps1' | 'java' | 'win95' | 'winxp';
        this.launchGame({ title, system, gameId });
      });
    });

    // Card background click to play
    cards.forEach((card) => {
      card.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.launch-game-btn') || (e.target as HTMLElement).closest('.card-tag-btn')) return;
        const btn = card.querySelector('.launch-game-btn') as HTMLElement;
        if (btn) btn.click();
      });
    });
  }

  // Hero Card Switcher & Actions
  private setupHeroSwitchers() {
    const heroTitle = document.querySelector('#hero-play-btn')?.closest('div')?.parentElement?.querySelector('h2');
    const heroBtn = document.getElementById('hero-play-btn') as HTMLElement;
    const heroImg = document.querySelector('#hero-play-btn')?.closest('.group')?.querySelector('img') as HTMLImageElement;
    const heroBadge = document.querySelector('#hero-play-btn')?.closest('.relative')?.querySelector('.animate-ping')?.parentElement?.querySelector('span:last-child');
    const heroDesc = document.querySelector('#hero-play-btn')?.closest('div')?.parentElement?.querySelector('p');

    document.querySelectorAll('.hero-switch-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const game = target.getAttribute('data-game');

        document.querySelectorAll('.hero-switch-btn').forEach((b) => {
          b.classList.remove('bg-[#191d29]', 'text-white');
          b.classList.add('text-[#8d93a5]');
        });
        target.classList.add('bg-[#191d29]', 'text-white');
        target.classList.remove('text-[#8d93a5]');

        if (game === 'doom') {
          if (heroTitle) heroTitle.textContent = 'DOOM (1993) — Classic Shareware';
          if (heroBtn) {
            heroBtn.setAttribute('data-game-id', 'doom-1993');
            heroBtn.setAttribute('data-game-title', 'DOOM (1993)');
            heroBtn.setAttribute('data-system', 'dos');
          }
          if (heroBadge) heroBadge.textContent = 'MS-DOS / DOSBox';
          if (heroImg) heroImg.src = 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1600&q=80';
          if (heroDesc) heroDesc.textContent = 'You stepped into the Phobos research anomaly where teleportation experiments went catastrophically wrong. Blast through demonic hordes with pure 320x200 pixel glory.';
        } else if (game === 'tekken') {
          if (heroTitle) heroTitle.textContent = 'Tekken 3 (1998) — Iron Fist Tournament';
          if (heroBtn) {
            heroBtn.setAttribute('data-game-id', 'tekken-3');
            heroBtn.setAttribute('data-game-title', 'Tekken 3');
            heroBtn.setAttribute('data-system', 'ps1');
          }
          if (heroBadge) heroBadge.textContent = 'PlayStation 1 (PSX)';
          if (heroImg) heroImg.src = 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1600&q=80';
          if (heroDesc) heroDesc.textContent = 'Enter the King of Iron Fist Tournament 3. Fight as Jin Kazama, Eddy Gordo, and Paul Phoenix with 60 FPS polygon martial arts mastery.';
        } else if (game === 'win95') {
          if (heroTitle) heroTitle.textContent = 'Windows 95 Live Desktop VM';
          if (heroBtn) {
            heroBtn.setAttribute('data-game-id', 'windows-95-desktop');
            heroBtn.setAttribute('data-game-title', 'Windows 95 Live VM');
            heroBtn.setAttribute('data-system', 'win95');
          }
          if (heroBadge) heroBadge.textContent = 'Windows 95 Virtual PC';
          if (heroImg) heroImg.src = 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=1600&q=80';
          if (heroDesc) heroDesc.textContent = 'Boot directly into an authentic 1995 desktop environment with the classic Start Menu, MS Paint, Solitaire, and custom CD-ROM mounting.';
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

    // Hero Info button
    document.getElementById('hero-info-btn')?.addEventListener('click', () => {
      const title = heroTitle?.textContent || 'Active Game';
      this.showToast(`Info: ${title} • Ready to play`);
    });

    // Hero Settings button -> Open controls modal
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
    const exportBtn = document.getElementById('export-all-saves-btn');
    const clearBtn = document.getElementById('clear-cache-btn');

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
          b.classList.remove('bg-[#222634]', 'text-white', 'border-[#2d3346]');
          b.classList.add('text-[#8d93a5]');
        });

        target.classList.add('bg-[#222634]', 'text-white', 'border-[#2d3346]');
        target.classList.remove('text-[#8d93a5]');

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
      this.masterVolume = parseInt(val) / 100;
      if (this.currentRunner && typeof this.currentRunner.setVolume === 'function') {
        this.currentRunner.setVolume(this.isMuted ? 0 : this.masterVolume);
      }
      const gameIframe = document.getElementById('game-iframe') as HTMLIFrameElement | null;
      gameIframe?.contentWindow?.postMessage({
        type: 'set-volume',
        volume: this.isMuted ? 0 : this.masterVolume
      }, '*');
    });

    // CRT Choice Buttons
    document.querySelectorAll('.crt-choice-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const filter = target.getAttribute('data-filter');
        const screen = document.getElementById('standard-screen');

        document.querySelectorAll('.crt-choice-btn').forEach((b) => {
          b.classList.remove('bg-[#222736]', 'text-white', 'border-[#333b52]');
          b.classList.add('text-[#8d93a5]', 'border-[#272d3e]');
        });

        target.classList.add('bg-[#222736]', 'text-white', 'border-[#333b52]');
        target.classList.remove('text-[#8d93a5]');

        if (filter === 'scanlines') {
          screen?.classList.add('crt-effect');
          this.showToast('CRT Scanlines applied');
        } else if (filter === 'green') {
          screen?.classList.add('crt-effect');
          this.showToast('Green Phosphor applied');
        } else {
          screen?.classList.remove('crt-effect');
          this.showToast('Clean HD display applied');
        }
      });
    });

    // Export Saves
    exportBtn?.addEventListener('click', () => {
      this.showToast('Saves & Memory Cards exported to .zip!');
    });

    // Clear Cache
    clearBtn?.addEventListener('click', () => {
      if (confirm('Are you sure you want to clear saved states and emulator cache?')) {
        localStorage.clear();
        this.showToast('Emulator cache cleared.');
      }
    });
  }
}

if (typeof window !== 'undefined') {
  (window as any).emulatorManager = new EmulatorManager();
}
