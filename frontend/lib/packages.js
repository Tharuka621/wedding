export const INVITATION_PACKAGES = {
    basic: {
        name: 'Basic',
        amount: 2500,
        description: 'Everything needed for a beautiful digital invitation.',
        features: ['Event details, venue and map', 'RSVP management', 'One invitation photo'],
        canSwitchTemplate: false,
        canUsePersonal: false,
        canCustomizeColors: false,
        maxPhotos: 1,
    },
    standard: {
        name: 'Standard',
        amount: 3000,
        description: 'More personalization for your celebration.',
        features: ['Everything in Basic', 'Personal invitations for guests', 'Custom invitation colors', 'Up to 3 photos'],
        canSwitchTemplate: false,
        canUsePersonal: true,
        canCustomizeColors: true,
        maxPhotos: 3,
    },
    premium: {
        name: 'Premium',
        amount: 5000,
        description: 'The complete invitation experience.',
        features: ['Everything in Standard', 'All invitation designs', 'Wedding details and photo gallery', 'Unlimited photos'],
        canSwitchTemplate: true,
        canUsePersonal: true,
        canCustomizeColors: true,
        maxPhotos: Infinity,
    },
};

export function getInvitationPackage(code) {
    return INVITATION_PACKAGES[code] || INVITATION_PACKAGES.basic;
}
