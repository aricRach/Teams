import {Component, inject} from '@angular/core';
import {ReactiveFormsModule} from '@angular/forms';
import {ProtectedPageCodeService} from './protected-page-code.service';

@Component({
  selector: 'app-protected-page-code',
  imports: [ReactiveFormsModule],
  providers: [ProtectedPageCodeService],
  templateUrl: './protected-page-code.component.html',
  styleUrl: './protected-page-code.component.scss'
})
export class ProtectedPageCodeComponent {
  protected protectedPageCodeService = inject(ProtectedPageCodeService);
}
