import {Component, DestroyRef, inject, OnInit} from '@angular/core';
import {FormLayoutComponent} from '../../shared/layouts/form-layout/form-layout.component';
import {ReactiveFormsModule} from '@angular/forms';

import {RegisterPlayersService} from '../services/register-players.service';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {PlayersTableComponent} from '../../shared/players-table/players-table.component';

@Component({
  selector: 'app-register-players',
  imports: [ReactiveFormsModule, FormLayoutComponent, PlayersTableComponent],
  templateUrl: './register-players.component.html',
  providers: [RegisterPlayersService]
})
export class RegisterPlayersComponent implements OnInit{

  private destroyRef = inject(DestroyRef);

  registerPlayersService = inject(RegisterPlayersService)

  ngOnInit(): void {
    this.registerPlayersService.form()
      .valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.registerPlayersService.lockNavigation();
      });
  }
}
