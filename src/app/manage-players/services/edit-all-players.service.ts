import {computed, inject, Injectable, signal} from '@angular/core';
import {toObservable, toSignal} from '@angular/core/rxjs-interop';
import {FormArray, FormBuilder, FormGroup, Validators} from '@angular/forms';
import {map, startWith, switchMap} from 'rxjs';
import {PopupsService} from 'ui';
import {PlayersService} from '../../players/players.service';
import {Player, PLAYER_NAME_MAX_LENGTH} from '../../players/models/player.model';
import {PlayerDetailsClashError} from '../../players/errors/player-details-clash-error';
import {createMutation} from '../../shared/optimistic/run-optimistic';
import {EditAllPlayersApiService} from './edit-all-players-api.service';
import {EditedPlayerDetails, findChangedPlayers, haveSameTableDetails, PlayerRow} from '../edit-all-players/utils/changed-players.util';
import {buildMemberEmailsDiff, emailsInUseAfterSave, MemberEmailsDiff} from '../edit-all-players/utils/member-emails-diff.util';
import {findPlayerDetailsClash} from '../edit-all-players/utils/player-details-clash.util';
import {notBlankValidator} from '../../shared/players-table/utils/not-blank.validator';

@Injectable()
export class EditAllPlayersService {

  private playersService = inject(PlayersService);
  private popupsService = inject(PopupsService);
  private editAllPlayersApiService = inject(EditAllPlayersApiService);
  private fb = inject(FormBuilder);

  /**
   * Active players, guests included, by name: what the table starts from and is compared to.
   * Players load from a live Firestore listener, so this only counts as changed when a table detail
   * changes; a team move or photo, or the same data coming in again, must not wipe the admin's edits.
   */
  readonly savedPlayers = computed(() =>
    this.playersService.flattenPlayers(true, true).sort((first, second) => first.name.localeCompare(second.name)),
    {equal: haveSameTableDetails});
  readonly guestCount = computed(() => this.savedPlayers().filter(player => player.isGuest).length);
  /** Hides guest rows from the table only: their edits are kept and saved. */
  readonly hideGuests = signal(false);
  readonly hideGuestsLabel = computed(() =>
    this.hideGuests() ? `Show guests (${this.guestCount()})` : `Hide guests (${this.guestCount()})`);

  toggleHideGuests() {
    this.hideGuests.update(hide => !hide);
  }

  private savedPlayersById = computed(() => new Map(this.savedPlayers().map(player => [player.id, player])));

  // Rebuilt when the saved players' details change: once they load, and after a save, so nothing shows as changed.
  readonly form = computed(() => this.fb.group({
    players: this.fb.array(this.savedPlayers().map(player => this.createPlayerRow(player))),
  }));
  readonly rows = computed(() => this.form().controls.players as FormArray<FormGroup>);

  // The rows' values as a signal: follows the current form and each edit in it.
  private rowValues = toSignal(toObservable(this.rows).pipe(
    switchMap(rows => rows.valueChanges.pipe(startWith(null), map(() => rows.getRawValue() as PlayerRow[]))),
  ), {initialValue: [] as PlayerRow[]});

  readonly changedPlayers = computed(() => findChangedPlayers(this.rowValues(), this.savedPlayersById()));
  readonly changedRowIds = computed(() => new Set(this.changedPlayers().map(player => player.id)));
  readonly hasChanges = computed(() => this.changedPlayers().length > 0);
  /**
   * Only the changed rows must be valid, so an older player saved before today's rules (a long name,
   * an odd email) doesn't block saving others. Reads rowValues so it reruns on every edit: the form's
   * validity isn't a signal.
   */
  readonly canSave = computed(() => {
    this.rowValues();
    const changedRowIds = this.changedRowIds();
    return changedRowIds.size > 0
      && this.rows().controls.every(row => !changedRowIds.has(row.get('id')?.value) || row.valid);
  });

  readonly saveChanges = createMutation({
    run: async (changedPlayers: EditedPlayerDetails[]) => {
      const group = this.playersService.selectedGroup();
      // Read fresh from Firestore: the clash check, the old emails and the emails still in use all come from it.
      const allPlayers = await this.editAllPlayersApiService.getAllPlayerDetails(group.id);
      const clash = findPlayerDetailsClash(allPlayers, changedPlayers);
      if (clash) throw new PlayerDetailsClashError(clash);

      const emailsInUse = emailsInUseAfterSave(allPlayers, changedPlayers, [group.createdBy ?? '', ...(group.admins ?? [])]);
      const storedPlayersById = new Map(allPlayers.map(player => [player.id, player]));
      const memberEmailsDiff = buildMemberEmailsDiff(changedPlayers, storedPlayersById, emailsInUse);
      await this.editAllPlayersApiService.saveEditedPlayers(group.id, changedPlayers, memberEmailsDiff);
      return {groupId: group.id, memberEmailsDiff};
    },
    onSuccess: ({groupId, memberEmailsDiff}, changedPlayers) => {
      this.popupsService.addSuccessPopOut(changedPlayers.length > 1
        ? `${changedPlayers.length} players updated.`
        : `${changedPlayers[0].name} updated.`);
      // Saved, but another group was picked meanwhile: its players and members must not be touched.
      if (this.playersService.selectedGroup()?.id !== groupId) return;
      // Only the edited fields, on each player as they are now: savedPlayers may hold an older copy
      // (it ignores photo/team changes), which would bring back an old photo, team or statistics.
      const currentPlayersById = new Map(this.playersService.flattenPlayers(false, true).map(player => [player.id, player]));
      for (const changedPlayer of changedPlayers) {
        const currentPlayer = currentPlayersById.get(changedPlayer.id);
        if (currentPlayer) this.playersService.updatePlayerSignal({...currentPlayer, ...changedPlayer});
      }
      this.updateGroupMembers(memberEmailsDiff);
    },
    onError: (error) => this.popupsService.addErrorPopOut(error instanceof PlayerDetailsClashError
      ? error.message
      : 'Could not save the players, so nothing was changed. Please try again.'),
  });

  // Duplicates are checked in saveChanges against every player, inactive ones too, and only for changed
  // players, so two older players that already share an email don't block every save.
  save() {
    if (!this.canSave()) return;
    void this.saveChanges.run(this.changedPlayers());
  }

  private createPlayerRow(player: Player) {
    return this.fb.group({
      id: [player.id],
      name: [player.name, [Validators.required, notBlankValidator, Validators.maxLength(PLAYER_NAME_MAX_LENGTH)]],
      rating: [player.rating, [Validators.required, Validators.min(1), Validators.max(10)]],
      email: [player.email ?? '', Validators.email],
      // Shown only: guest status and the photo are changed on Edit Player.
      isGuest: [player.isGuest ?? false],
      photoUrl: [player.photoUrl],
    });
  }

  private updateGroupMembers({emailsToRemove, emailsToAdd}: MemberEmailsDiff) {
    if (!emailsToRemove.length && !emailsToAdd.length) return;
    const removed = new Set(emailsToRemove);
    this.playersService.selectedGroup.update((group: any) => {
      const members = (group?.members ?? []).filter((email: string) => !removed.has(email));
      return {...group, members: [...new Set([...members, ...emailsToAdd])]};
    });
    this.playersService.userGroups.set(null);
  }
}
