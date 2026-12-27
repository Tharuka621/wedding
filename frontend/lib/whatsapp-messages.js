// The WhatsApp message an owner sends with guest links. Owners can reword it and save it with the
// invitation (customData.whatsappMessages); {name}, {title} and {link} are filled in for each guest.

export const WHATSAPP_MESSAGE_KINDS = ['invite', 'reminder'];
// WhatsApp links put the message in the address, which phones cut off past a few thousand characters.
export const MAX_WHATSAPP_MESSAGE_LENGTH = 1000;

export const DEFAULT_WHATSAPP_MESSAGES = {
    invite: "Hi {name}, you're invited to {title}! Please view your personal invitation and RSVP here: {link}",
    reminder: 'Hi {name}, a friendly reminder to RSVP for {title}: {link}',
};

export const WHATSAPP_PLACEHOLDERS = [
    ['{name}', "Guest's name"],
    ['{title}', 'Invitation title'],
    ['{link}', "Guest's personal link"],
];

export function validateWhatsappMessages(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        return false;
    return Object.entries(value).every(([kind, message]) => WHATSAPP_MESSAGE_KINDS.includes(kind)
        && typeof message === 'string' && message.trim().length > 0 && message.length <= MAX_WHATSAPP_MESSAGE_LENGTH);
}

/** The owner's saved wording for this kind of message, or the standard wording. */
export function savedWhatsappMessage(invitation, kind) {
    const saved = invitation?.customData?.whatsappMessages?.[kind];
    return typeof saved === 'string' && saved.trim() ? saved : DEFAULT_WHATSAPP_MESSAGES[kind];
}

/** One guest's message. The personal link is added at the end when the wording leaves out {link}. */
export function fillWhatsappMessage(template, { name, title, link }) {
    const values = { name: name ?? '', title: title ?? '', link: link ?? '' };
    const filled = String(template).replace(/\{(name|title|link)\}/gi, (_, key) => values[key.toLowerCase()]);
    return /\{link\}/i.test(template) || !link ? filled : `${filled.trimEnd()}\n${link}`;
}

/** Opens a WhatsApp chat with the message ready. Not wa.me: its redirect replaces emojis with question marks. */
export function whatsappUrl(phone, message) {
    return `https://api.whatsapp.com/send?phone=${String(phone).replace(/\D/g, '')}&text=${encodeURIComponent(message)}`;
}
