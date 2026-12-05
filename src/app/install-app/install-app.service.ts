import {computed, inject, Injectable, signal} from '@angular/core';
import {PopupsService} from 'ui';

/** Chrome/Edge event that lets us open the browser's "Install app" prompt from our own button. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * "Install app" button: adds the site to the phone's home screen (manifest only, no service worker).
 * Android/desktop get the browser's install prompt; iPhone can't be prompted, so we show how to do it.
 * Created at app start (app.config.ts) so the early `beforeinstallprompt` event isn't missed.
 */
@Injectable({providedIn: 'root'})
export class InstallAppService {
  private popupsService = inject(PopupsService);

  private installPrompt = signal<BeforeInstallPromptEvent | null>(null);
  private isInstalled = signal(isRunningAsInstalledApp());
  private isIphone = isIosDevice();

  showInstall = computed(() => !this.isInstalled() && (!!this.installPrompt() || this.isIphone));

  constructor() {
    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault(); // keep the event so our button can open the prompt
      this.installPrompt.set(event as BeforeInstallPromptEvent);
    });
    window.addEventListener('appinstalled', () => {
      this.installPrompt.set(null);
      this.isInstalled.set(true);
    });
  }

  async install() {
    const installPrompt = this.installPrompt();
    if (!installPrompt) {
      this.popupsService.addWarningPopOut('To install: open this page in Safari, tap Share, then "Add to Home Screen".');
      return;
    }
    this.installPrompt.set(null); // a prompt can only be used once, so clear it before a second tap can reuse it
    await installPrompt.prompt();
  }
}

function isRunningAsInstalledApp(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
}

function isIosDevice(): boolean {
  const isIpadOnDesktopMode = navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || isIpadOnDesktopMode;
}
