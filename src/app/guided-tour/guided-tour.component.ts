import {Component, inject} from '@angular/core';
import {A11yModule} from '@angular/cdk/a11y';
import {CdkConnectedOverlay, ConnectedPosition} from '@angular/cdk/overlay';
import {GuidedTourService} from './guided-tour.service';

/** The dimmed page, the highlighted item and the tip next to it. */
@Component({
  selector: 'app-guided-tour',
  imports: [CdkConnectedOverlay, A11yModule],
  templateUrl: './guided-tour.component.html',
  styleUrl: './guided-tour.component.scss',
})
export class GuidedTourComponent {
  protected guidedTourService = inject(GuidedTourService);

  /** Below the item, or above it when there's no room. */
  protected readonly positions: ConnectedPosition[] = [
    {originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top', offsetY: 16},
    {originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom', offsetY: -16},
  ];
}
