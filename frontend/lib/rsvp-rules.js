export function isRsvpClosed(deadline, now = new Date()) {
    if (!deadline || !/^\d{4}-\d{2}-\d{2}$/.test(deadline))
        return false;
    const closesAt = new Date(`${deadline}T23:59:59+05:30`);
    return !Number.isNaN(closesAt.getTime()) && now.getTime() > closesAt.getTime();
}
function validLimit(value) {
    return Number.isInteger(value) && Number(value) > 0 ? Number(value) : undefined;
}
export function getPartyLimit(invitationLimit, guestLimit) {
    var _a;
    const invitationMax = (_a = validLimit(invitationLimit)) !== null && _a !== void 0 ? _a : 6;
    const guestMax = validLimit(guestLimit);
    return guestMax ? Math.min(invitationMax, guestMax) : invitationMax;
}
