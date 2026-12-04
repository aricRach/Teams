// A square, face-centred crop at avatar size, in the lightest format the browser supports.
const AVATAR_TRANSFORMATION = 'c_fill,g_face,w_200,h_200,f_auto,q_auto';

/** The Cloudinary URL of an uploaded photo, cropped for the player avatar circle. */
export function playerPhotoUrl(uploadedUrl: string): string {
  return uploadedUrl.replace('/upload/', `/upload/${AVATAR_TRANSFORMATION}/`);
}
