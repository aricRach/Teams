import {computed, inject, linkedSignal} from '@angular/core';
import {PlayersService} from '../../players/players.service';
import {DynamicComponentsTypes, FormField, genericValidators, ModalsService, PopupsService, subInputType} from 'ui';
import {Player, PLAYER_NAME_MAX_LENGTH} from '../../players/models/player.model';
import {FormGroup, Validators} from '@angular/forms';
import {ManagePlayersService} from './manage-players.service';
import {MediaService} from '../../media/media.service';
import {PlayersApiService} from '../../players/players-api.service';
import {PlayerPhotoApiService} from './player-photo-api.service';
import {createMutation} from '../../shared/optimistic/run-optimistic';
import {playerPhotoUrl} from '../edit-player/utils/player-photo-url.util';

export class EditPlayerService {

  playersService = inject(PlayersService);
  modalsService = inject(ModalsService);
  managePlayersService = inject(ManagePlayersService);
  private mediaService = inject(MediaService);
  private playersApiService = inject(PlayersApiService);
  private playerPhotoApiService = inject(PlayerPhotoApiService);
  private popupsService = inject(PopupsService);

  // @ts-ignore
  controls = computed<FormField[]>(() => this.buildEditPlayerDetailsFields());
  shouldDisabledFields = computed(() => !this.managePlayersService.selectedPlayer())
  selectedPlayer = computed(() => this.managePlayersService.selectedPlayer());
  isSavingDetails = this.playersService.updatePlayerDetails.pending;
  isDeleting = this.playersService.setPlayerActiveStatus.pending;

  // Uploads to the group's players folder on Cloudinary, then saves the cropped URL on the player and deletes the old photo.
  readonly changePhoto = createMutation({
    run: async (player: Player, file: File) => {
      const groupId = this.playersService.selectedGroup().id;
      const uploaded = await this.mediaService.upload(file, `groups/${groupId}/players`);
      if (!uploaded?.secure_url) throw new Error(uploaded?.error?.message ?? 'Upload failed');
      const photoUrl = playerPhotoUrl(uploaded.secure_url);
      const oldPhotoUrl = await this.playersApiService.setPlayerPhoto(groupId, player.id, photoUrl);
      // In the background: the new photo is already saved.
      if (oldPhotoUrl) void this.playerPhotoApiService.deleteUnusedPhoto(groupId, player.id, oldPhotoUrl);
      return photoUrl;
    },
    onSuccess: (photoUrl, player) => {
      // The player as they are now: details may have been saved while the photo uploaded.
      const currentPlayer = this.playersService.flattenPlayers(false, true).find(groupPlayer => groupPlayer.id === player.id) ?? player;
      this.playersService.updatePlayerSignal({...currentPlayer, photoUrl});
      // Not set on selectedPlayer: that rebuilds the form and would drop edits not saved yet.
      if (this.selectedPlayer()?.id === player.id) this.uploadedPhotoUrl.set(photoUrl);
    },
    onError: (_error, player) => this.popupsService.addErrorPopOut(`Could not upload a photo for ${player.name}, please try again.`),
  });
  isUploadingPhoto = this.changePhoto.pending;

  // A photo uploaded for the selected player on this visit; cleared when another player is picked.
  private uploadedPhotoUrl = linkedSignal<string | undefined, string | null>({
    source: () => this.selectedPlayer()?.id,
    computation: () => null,
  });
  /** The selected player's photo, including one just uploaded. */
  playerPhotoUrl = computed(() => this.uploadedPhotoUrl() ?? this.selectedPlayer()?.photoUrl);

  onPhotoSelected(event: Event) {
    const fileInput = event.target as HTMLInputElement;
    const file = fileInput.files?.[0];
    // Cleared so choosing the same file again still fires a change.
    fileInput.value = '';
    const player = this.selectedPlayer();
    if (file && player) void this.changePhoto.run(player, file);
  }

  editPlayer(playerDetails: FormGroup<any>) {
    const details = playerDetails.getRawValue();
    details.rating = Number(details.rating);
    void this.playersService.updatePlayerDetails.run(this.managePlayersService.selectedPlayer(), {...this.managePlayersService.selectedPlayer(), ...details});
  }

  private buildEditPlayerDetailsFields() {
    return [
      {
        alias: 'name:',
        name: 'name',
        disabled: this.shouldDisabledFields(),
        value: this.selectedPlayer()?.name,
        dynamicComponent: DynamicComponentsTypes.INPUT,
        validators: {
          ...genericValidators.required,
          maxlength: {
            validatorFn: Validators.maxLength(PLAYER_NAME_MAX_LENGTH),
            errorMsg: `Name must be at most ${PLAYER_NAME_MAX_LENGTH} characters`,
            hint: { maximumLength: PLAYER_NAME_MAX_LENGTH },
          },
        },
      },
      {
        alias: 'rating:',
        name: 'rating',
        disabled: this.shouldDisabledFields(),
        value: this.selectedPlayer()?.rating,
        dynamicComponent: DynamicComponentsTypes.INPUT,
        subInputType: subInputType.NUMBER,
        validators: {
          ...genericValidators.required,
          min: { validatorFn: Validators.min(1), errorMsg: 'Rating must be at least 1' },
          max: { validatorFn: Validators.max(10), errorMsg: 'Rating must be at most 10' },
        },
      },
      {
        alias: 'email:',
        name: 'email',
        disabled: this.shouldDisabledFields(),
        value: this.selectedPlayer()?.email,
        dynamicComponent: DynamicComponentsTypes.INPUT,
        validators: {
          email: {
            validatorFn: Validators.email,
            errorMsg: 'Must be a valid email address',
          }
        }
      },
      {
        alias: 'Is guest:',
        name: 'isGuest',
        disabled: this.shouldDisabledFields(),
        value: this.selectedPlayer()?.isGuest || false,
        dynamicComponent: DynamicComponentsTypes.CHECKBOX,
        validators: {},
      },
    ]
  }

  deletePlayer() {
    this.modalsService.openConfirmModal({
      title: `Delete ${this.selectedPlayer()?.name}?`,
      description: 'They move to inactive players and leave the teams and the statistics table. Their past matches still count in Player Stats and Leaders. You can reactivate them later.',
      confirmBtn: 'delete player',
      danger: true,
    }).afterClosed().subscribe((result) => {
      if(result) {
        this.playersService.setPlayerActiveStatus.run(this.selectedPlayer()!, false).then(done => { if (done) this.managePlayersService.removeSelectedPlayer(); });
      }
    });
  }
}
