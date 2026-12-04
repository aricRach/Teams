import { Injectable } from '@angular/core';
import { environment } from "../../environments/environment";

@Injectable({ providedIn: 'root' })
export class MediaService {
  private cloudName = environment.storageCloudName;
  private uploadPreset = environment.storageUploadPreset;

  // Uploads a file to Cloudinary into the given folder (e.g. groups/<groupId>/players).
  upload(file: File, folder: string) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', this.uploadPreset);
    // Only works when the upload preset has no fixed folder: an unsigned preset's folder wins over this one.
    formData.append('folder', folder);

    return fetch(`https://api.cloudinary.com/v1_1/${this.cloudName}/auto/upload`, {
      method: 'POST',
      body: formData
    }).then(res => res.json());
  }
}
