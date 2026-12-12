export function toTemplateCard(template, index) {
    return Object.assign(Object.assign({}, template), { bgColor: template.colors.secondary, primaryColor: template.colors.primary, secondaryColor: template.colors.accent, symbol: ['✦', '❋', '❀', '♡'][index % 4], isPremium: index % 6 === 5 });
}
