import {Injectable, inject, signal} from '@angular/core';
import {PopupsService} from 'ui';
import {createMutation} from '../../shared/optimistic/run-optimistic';

const IMAGE_NAME = 'teams.png';

/**
 * Turns an element drawn off screen into a PNG and sends it: the phone's share sheet (WhatsApp...)
 * or a download where sharing files isn't supported.
 * The image is made first and shown as a preview, because the share sheet only opens straight from a tap.
 */
@Injectable()
export class ShareImageService {
  private popupsService = inject(PopupsService);

  /** True while the off-screen element should be drawn. */
  readonly isDrawing = signal(false);
  readonly previewUrl = signal<string | null>(null);
  private imageFile: File | null = null;

  readonly canShareFiles = typeof navigator.canShare === 'function'
    && navigator.canShare({files: [new File([], IMAGE_NAME, {type: 'image/png'})]});
  readonly sendLabel = this.canShareFiles ? 'Share' : 'Download';

  readonly createImage = createMutation({
    run: async (elementId: string) => {
      this.isDrawing.set(true);
      try {
        const element = await this.waitForElement(elementId);
        const {toBlob} = await import('html-to-image');
        const blob = await toBlob(element, {pixelRatio: 1});
        if (!blob) throw new Error('The image came out empty');
        return new File([blob], IMAGE_NAME, {type: 'image/png'});
      } finally {
        this.isDrawing.set(false);
      }
    },
    onSuccess: (file) => {
      this.imageFile = file;
      this.previewUrl.set(URL.createObjectURL(file));
    },
    onError: () => this.popupsService.addErrorPopOut('Could not create the teams image, please try again.'),
  });

  // Called from the preview's button, so the share sheet opens from a tap.
  sendImage(title: string): void {
    const file = this.imageFile;
    const previewUrl = this.previewUrl();
    if (!file || !previewUrl) return;
    if (this.canShareFiles) {
      navigator.share({files: [file], title}).catch((error) => {
        if (error?.name !== 'AbortError') this.popupsService.addErrorPopOut('Could not open sharing, please try again.');
      });
    } else {
      const link = document.createElement('a');
      link.href = previewUrl;
      link.download = IMAGE_NAME;
      link.click();
    }
    this.closePreview();
  }

  closePreview(): void {
    const previewUrl = this.previewUrl();
    // A moment later, so a download started from this URL isn't cut off.
    if (previewUrl) setTimeout(() => URL.revokeObjectURL(previewUrl), 1000);
    this.previewUrl.set(null);
    this.imageFile = null;
  }

  // Waits for the element to be drawn and its photos to load, so they are in the image.
  private async waitForElement(elementId: string): Promise<HTMLElement> {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const element = document.getElementById(elementId);
    if (!element) throw new Error(`#${elementId} was not drawn`);
    const images = Array.from(element.querySelectorAll('img'));
    await Promise.all(images.map(image => image.decode().catch(() => undefined)));
    return element;
  }
}
