import {inject, Injectable, linkedSignal, signal} from '@angular/core';
import {PopupsService} from 'ui';
import {RegisterPlayersApiService} from './register-players-api.service';
import {PlayersService} from '../../players/players.service';
import {MembersService} from '../../admin/services/members.service';
import {DuplicatePlayerError} from '../../players/errors/duplicate-player-error';
import {createMutation} from '../../shared/optimistic/run-optimistic';
import {Statistics, PLAYER_NAME_MAX_LENGTH} from '../../players/models/player.model';
import {Router} from '@angular/router';
import {NavigationService} from '../../shared/navigation/navigation.service';
import {FormArray, FormBuilder, FormGroup, Validators} from '@angular/forms';
import {findDuplicateNamesAndEmails} from '../utils/unique-names-emails.util';
import {notBlankValidator} from '../../shared/players-table/utils/not-blank.validator';

export interface NewPlayer {
  name: string;
  rating: number;
  email?: string;
  isGuest: boolean;
  isActive?: boolean;
  statistics: Statistics;
}

@Injectable()
export class RegisterPlayersService {

  registerPlayersApiService = inject(RegisterPlayersApiService);
  popupsService = inject(PopupsService);
  playersService = inject(PlayersService);
  membersService = inject(MembersService);
  navigationService = inject(NavigationService);
  router = inject(Router);
  private popoutService = inject(PopupsService);
  readonly registerPlayers = createMutation({
    run: async (newPlayersDetails: NewPlayer[]) => {
      await this.addPlayers(newPlayersDetails);
      await this.addMembers(newPlayersDetails);
    },
    onSuccess: () => {
      this.navigationService.unlockNavigation();
      this.router.navigate([this.playersService.groupUrl('game')]);
    },
    onError: (error) => this.popoutService.addErrorPopOut(error instanceof DuplicatePlayerError
      ? error.message
      : 'An Error occurred, please try again later.'),
  });
  fb = inject(FormBuilder);
  form = signal(this.fb.group({
    players: this.fb.array([this.createPlayerRow()])
  }))

  players = linkedSignal(() => this.form().get('players') as FormArray<FormGroup>)

  createPlayerRow() {
    return this.fb.group({
      name: ['', [Validators.required, notBlankValidator, Validators.maxLength(PLAYER_NAME_MAX_LENGTH)]],
      rating: ['', [Validators.required, Validators.min(1), Validators.max(10)]],
      email: ['', Validators.email],
      isGuest: [false]
    });
  }

  addRow() {
    this.players.update((players) => {
      players.push(this.createPlayerRow());
      return players;
    })
  }

  removeRow(index: number) {
    if (this.players().length > 1) {
      this.players.update(players => {
        players.removeAt(index);
        return players
      })
    }
  }

  async submit() {
    this.form().markAllAsTouched();
    if (this.form().valid) {
      await this.addNewPlayers(this.players().value);
    }
  }

  async addNewPlayers(newPlayersDetails: NewPlayer[]) {
    const duplicates = findDuplicateNamesAndEmails(newPlayersDetails);
    if (duplicates.length) {
      this.popupsService.addErrorPopOut(duplicates.join('\n'));
      return;
    }
    await this.registerPlayers.run(newPlayersDetails);
  }

  async addPlayers(newPlayersDetails: NewPlayer[]) {
    const newPlayers = newPlayersDetails.map((p =>
      ({...p, name: p.name.trim().toLowerCase(), isActive: true, statistics: {} as Statistics})));
    const addedPlayers = await this.registerPlayersApiService.addPlayersToGroup(this.playersService.selectedGroup().id, newPlayers);
    this.playersService.addPlayersSignal(addedPlayers);
    this.popupsService.addSuccessPopOut(
      `${newPlayersDetails.length > 1
        ? 'Players added successfully'
        : `${newPlayersDetails[0].name} added successfully`}`
    );
  }

  async addMembers(newPlayersDetails: NewPlayer[]) {
    const emails = [...new Set(
      newPlayersDetails
        .map(p => p.email?.trim().toLowerCase())
        .filter(email => !!email)
    )] as string[];
    await this.membersService.addMembers(this.playersService.selectedGroup().id, emails);
  }

  lockNavigation() {
    this.navigationService.lockNavigation();
  }
}
