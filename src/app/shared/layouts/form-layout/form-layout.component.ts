import {Component, input} from '@angular/core';

@Component({
  selector: 'app-form-layout',
  templateUrl: './form-layout.component.html',
  styleUrl: './form-layout.component.scss',
  host: {'[class.wide]': 'wide()'},
})
export class FormLayoutComponent {
  // Not named `title`: a static `title="..."` attribute would also become a native tooltip on the whole page.
  readonly heading = input<string>();
  /** Data-page width instead of the narrow form width, for forms that are tables (Register / Edit All Players). */
  readonly wide = input(false);
}
