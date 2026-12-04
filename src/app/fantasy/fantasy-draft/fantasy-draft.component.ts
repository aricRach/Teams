import {Component, inject, OnInit} from '@angular/core';
import {DragDropModule} from '@angular/cdk/drag-drop';
import {BoardLayoutComponent} from '../../shared/layouts/board-layout/board-layout.component';
import {FantasyDraftService} from '../services/fantasy-draft.service';
import {PitchComponent} from '../../shared/pitch/pitch.component';
import {PlayerAvatarComponent} from '../../shared/player-avatar/player-avatar.component';

@Component({
  selector: 'app-fantasy-draft',
  imports: [DragDropModule, BoardLayoutComponent, PitchComponent, PlayerAvatarComponent],
  providers: [FantasyDraftService],
  templateUrl: './fantasy-draft.component.html',
  styleUrl: './fantasy-draft.component.scss'
})
export class FantasyDraftComponent implements OnInit {
  // Public: exitFantasyDraftGuard reads isDraftDirty.
  fantasyDraftService = inject(FantasyDraftService);

  ngOnInit() {
    this.fantasyDraftService.load();
  }
}
