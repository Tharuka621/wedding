import { GOLDEN_PHOTO_SLOTS } from './wedding-golden';
import { MUSIC_URL_PATTERN } from './music';
import { validateWhatsappMessages } from './whatsapp-messages';
import { isRsvpClosed } from './rsvp-rules';
export function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export const MAX_TIMELINE_ITEMS = 12;
export const MAX_DESIGN_TEXTS = 60;
export const DESIGN_TEXT_KEY = /^[a-zA-Z][\w-]{0,39}$/;
/** Icons a design can draw beside a timeline event. Without one, the design picks from the event name. */
export const TIMELINE_ICONS = ['rings', 'ceremony', 'camera', 'dinner', 'cake', 'music', 'cheers', 'car', 'heart'];
function text(value, max, required = false) {
    return typeof value === 'string' && value.length <= max && (!required || value.trim().length > 0);
}
export function validateGuestInput(value, invitationLimit) {
    if (!isRecord(value))
        return 'Guest data must be an object.';
    if (!text(value.name, 100, true))
        return 'Guest name is required and must be 100 characters or fewer.';
    if (value.phone !== undefined && !text(value.phone, 20))
        return 'Phone must be 20 characters or fewer.';
    if (value.email !== undefined && value.email !== '' && (!text(value.email, 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value.email))))
        return 'Enter a valid email address of 254 characters or fewer.';
    if (value.maxPartySize !== undefined && (!Number.isInteger(value.maxPartySize) || Number(value.maxPartySize) < 1 || Number(value.maxPartySize) > invitationLimit))
        return `Guest party-size limit must be between 1 and ${invitationLimit}.`;
    return null;
}
export function validateGuestPatch(value, invitationLimit) {
    if (!isRecord(value))
        return 'Guest update must be an object.';
    if ('name' in value && !text(value.name, 100, true))
        return 'Guest name is required and must be 100 characters or fewer.';
    if ('phone' in value && !text(value.phone, 20))
        return 'Phone must be 20 characters or fewer.';
    if ('email' in value && value.email !== undefined && value.email !== '' && (!text(value.email, 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value.email))))
        return 'Enter a valid email address of 254 characters or fewer.';
    if ('revoked' in value && typeof value.revoked !== 'boolean')
        return 'Revoked must be true or false.';
    if (value.maxPartySize !== undefined && value.maxPartySize !== null && (!Number.isInteger(value.maxPartySize) || Number(value.maxPartySize) < 1 || Number(value.maxPartySize) > invitationLimit))
        return `Guest party-size limit must be between 1 and ${invitationLimit}.`;
    return null;
}
/** A reply the host records for a guest. 'pending' puts the guest back to "No reply". */
export function validateHostRsvp(value, partyLimit) {
    if (value.rsvpStatus === 'pending')
        return null;
    return validateRsvp({ rsvpStatus: value.rsvpStatus, partySize: value.partySize }, partyLimit);
}
/** A new reply-by date must be a real date whose replies are still open. */
export function validateNewRsvpDeadline(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
        return 'Choose a valid date.';
    const date = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
        return 'Choose a valid date.';
    return isRsvpClosed(value) ? 'Choose today or a later date.' : null;
}
export function validateRsvp(value, partyLimit, common = false) {
    if (!isRecord(value))
        return 'RSVP data must be an object.';
    if (!['attending', 'not_attending', 'maybe'].includes(String(value.rsvpStatus)))
        return 'Choose a valid RSVP response.';
    if (value.rsvpStatus === 'attending' && (!Number.isInteger(value.partySize) || Number(value.partySize) < 1 || Number(value.partySize) > partyLimit))
        return `Guest count must be between 1 and ${partyLimit}.`;
    if (value.rsvpStatus !== 'attending' && value.partySize !== undefined && (!Number.isInteger(value.partySize) || Number(value.partySize) !== 0))
        return 'Guest count must be zero unless attending.';
    if (value.rsvpMessage !== undefined && !text(value.rsvpMessage, 1000))
        return 'RSVP message must be 1000 characters or fewer.';
    if (common) {
        if (!text(value.name, 100, true))
            return 'Name is required and must be 100 characters or fewer.';
        const guestError = validateGuestInput({ name: value.name, phone: value.phone, email: value.email }, partyLimit);
        if (guestError)
            return guestError;
    }
    return null;
}
export function validateInvitationCustomData(value) {
    if (!isRecord(value))
        return false;
    const limits = { hostNames: 100, eventTitle: 160, date: 10, time: 10, venue: 250, message: 1000, guestName: 100, rsvpDeadline: 10, mapLink: 2048, photo: 1000000, firstParents: 250, secondParents: 250 };
    for (const [key, max] of Object.entries(limits))
        if (key in value && !text(value[key], max))
            return false;
    for (const key of ['hostNames', 'eventTitle', 'date', 'time', 'venue', 'message'])
        if (!text(value[key], limits[key], key === 'hostNames' || key === 'eventTitle'))
            return false;
    if (!isRecord(value.colors))
        return false;
    const colors = value.colors;
    if (!['primary', 'secondary', 'accent'].every((key) => typeof colors[key] === 'string' && /^#[0-9a-fA-F]{6}$/.test(String(colors[key]))))
        return false;
    if (value.maxPartySize !== undefined && (!Number.isInteger(value.maxPartySize) || Number(value.maxPartySize) < 1 || Number(value.maxPartySize) > 50))
        return false;
    if (value.photos !== undefined) {
        if (!isRecord(value.photos))
            return false;
        let totalSize = 0;
        for (const [slot, photo] of Object.entries(value.photos)) {
            if (!GOLDEN_PHOTO_SLOTS.includes(slot) || !text(photo, 1000000, true))
                return false;
            if (!/^(?:data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/=]+|https?:\/\/\S+)$/.test(String(photo)))
                return false;
            totalSize += String(photo).length;
        }
        // Eight photos must fit in one save request, which Vercel limits to 4.5 MB.
        if (totalSize > 3800000)
            return false;
    }
    if (value.timeline !== undefined) {
        if (!Array.isArray(value.timeline) || value.timeline.length > MAX_TIMELINE_ITEMS)
            return false;
        for (const item of value.timeline) {
            if (!isRecord(item) || typeof item.time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.time) || !text(item.title, 80, true))
                return false;
            if (item.note !== undefined && !text(item.note, 140))
                return false;
            if (item.icon !== undefined && !TIMELINE_ICONS.includes(item.icon))
                return false;
        }
    }
    if (value.texts !== undefined) {
        // Wording the customer changed in an uploaded design, keyed by the design's data-text names.
        if (!isRecord(value.texts))
            return false;
        const entries = Object.entries(value.texts);
        if (entries.length > MAX_DESIGN_TEXTS)
            return false;
        for (const [key, wording] of entries) {
            if (!DESIGN_TEXT_KEY.test(key) || !text(wording, 300, true))
                return false;
        }
    }
    if (value.whatsappMessages !== undefined && !validateWhatsappMessages(value.whatsappMessages))
        return false;
    if (value.music !== undefined) {
        if (!isRecord(value.music) || typeof value.music.url !== 'string' || !MUSIC_URL_PATTERN.test(value.music.url) || !text(value.music.name, 200))
            return false;
    }
    if (value.weddingDetails !== undefined) {
        if (!isRecord(value.weddingDetails))
            return false;
        const details = value.weddingDetails;
        for (const field of ['firstParents', 'secondParents', 'storyTitle', 'venueAddress'])
            if (!text(details[field], 250))
                return false;
        for (const field of ['firstPhone', 'secondPhone'])
            if (!text(details[field], 30))
                return false;
        if (!Array.isArray(details.events) || details.events.length !== 4)
            return false;
        for (const event of details.events) {
            if (!isRecord(event) || !text(event.title, 100, true) || !text(event.venue, 250) || typeof event.time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(event.time))
                return false;
        }
    }
    return true;
}
