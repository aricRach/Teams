import {Component, contentChild, input, TemplateRef} from '@angular/core';
import {NgTemplateOutlet} from '@angular/common';

/**
 * The striped football field. Each page passes its rows and draws its own cards:
 * <app-pitch [rows]="rows"><ng-template let-player>...card...</ng-template></app-pitch>
 */
@Component({
  selector: 'app-pitch',
  imports: [NgTemplateOutlet],
  templateUrl: './pitch.component.html',
  styleUrl: './pitch.component.scss',
})
export class PitchComponent<T> {
  readonly rows = input.required<T[][]>();
  protected readonly cardTemplate = contentChild.required<TemplateRef<{ $implicit: T }>>(TemplateRef);
}
