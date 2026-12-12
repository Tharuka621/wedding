import 'server-only';
import { createHash } from 'node:crypto';

// Photos are stored inside the invitation as data: URLs. List responses swap them for links to
// /api/invitations/<id>/photos/<slot>, so a list of many invitations stays far below Vercel's 4.5 MB response limit.
const isDataUrl = (value) => typeof value === 'string' && value.startsWith('data:');
const version = (value) => createHash('sha1').update(value).digest('hex').slice(0, 12);

export function withPhotoUrls(invitation) {
  const customData = invitation.customData ?? {};
  const link = (slot, value) => (isDataUrl(value) ? `/api/invitations/${encodeURIComponent(invitation.id)}/photos/${slot}?v=${version(value)}` : value);
  const photos = customData.photos && Object.fromEntries(Object.entries(customData.photos).map(([slot, value]) => [slot, link(slot, value)]));
  return { ...invitation, customData: { ...customData, photo: link('photo', customData.photo), photos } };
}

/** The stored photo for a slot: 'photo' is the single photo older designs use, other slots are in customData.photos. */
export function storedPhoto(invitation, slot) {
  const value = slot === 'photo' ? invitation.customData?.photo : invitation.customData?.photos?.[slot];
  return typeof value === 'string' ? value : null;
}
