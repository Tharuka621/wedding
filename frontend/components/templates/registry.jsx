import { HARDCODED_TEMPLATES } from '@/lib/mock-data';
import WeddingFloral from './wedding-floral';
import WeddingClassic from './wedding-classic';
import WeddingModern from './wedding-modern';
import WeddingTropical from './wedding-tropical';
import WeddingIvory from './wedding-ivory';
import WeddingGolden from './wedding-golden';
import WeddingKeepsake from './wedding-keepsake';
import BirthdayConfetti from './birthday-confetti';
import BirthdayFun from './birthday-fun';
import BirthdayElegant from './birthday-elegant';
import BabyPastel from './baby-pastel';
import BabyReveal from './baby-reveal';
import BabyWoodland from './baby-woodland';
import HouseModern from './house-modern';
import HouseTraditional from './house-traditional';
import HouseGarden from './house-garden';
import ReligiousAlmsgiving from './religious-almsgiving';
import ReligiousFirstBirthday from './religious-first-birthday';
import ReligiousPooja from './religious-pooja';
import CorporateConference from './corporate-conference';
import CorporateGala from './corporate-gala';
import CorporateLaunch from './corporate-launch';
import { CustomTemplateFrame } from './custom-template-frame';
import { isCustomTemplateId } from '@/lib/custom-template-render';
const components = {
    'wedding-classic': WeddingClassic,
    'wedding-modern': WeddingModern,
    'wedding-tropical': WeddingTropical,
    'wedding-ivory': WeddingIvory,
    'wedding-golden': WeddingGolden,
    'wedding-keepsake': WeddingKeepsake,
    'birthday-festive': BirthdayConfetti,
    'birthday-kids': BirthdayFun,
    'birthday-elegant': BirthdayElegant,
    'baby-pastel': BabyPastel,
    'baby-gender-reveal': BabyReveal,
    'baby-woodland': BabyWoodland,
    'house-modern': HouseModern,
    'house-traditional': HouseTraditional,
    'house-garden': HouseGarden,
    'religious-almsgiving': ReligiousAlmsgiving,
    'religious-first-birthday': ReligiousFirstBirthday,
    'religious-pooja': ReligiousPooja,
    'corporate-conference': CorporateConference,
    'corporate-gala': CorporateGala,
    'corporate-launch': CorporateLaunch,
};
export const templateRegistry = HARDCODED_TEMPLATES.map((template) => ({
    id: template.id,
    name: template.name,
    category: template.category,
    description: template.description,
    layout: ['wedding-classic', 'wedding-ivory', 'wedding-golden', 'wedding-keepsake'].includes(template.id) ? 'page' : undefined,
    supportsWeddingDetails: ['wedding-golden', 'wedding-keepsake'].includes(template.id),
    defaultColors: template.colors,
    Component: components[template.id],
}));
// Uploaded designs are not known at build time. Any custom id renders, and the frame reports a missing
// design itself. Details such as the name fill in once a page registers them from the server.
const customDetails = new Map();
const customComponents = new Map();
const CUSTOM_DEFAULT_COLORS = { primary: '#7a1424', secondary: '#fff8f0', accent: '#c49a45' };
export function registerCustomTemplates(templates) {
    templates.forEach((template) => customDetails.set(template.id, template));
}
function customComponent(id) {
    if (!customComponents.has(id))
        customComponents.set(id, function UploadedTemplate(props) { return <CustomTemplateFrame {...props} templateId={id}/>; });
    return customComponents.get(id);
}
function customTemplate(id) {
    const details = customDetails.get(id);
    return {
        id,
        name: details?.name ?? 'Custom design',
        category: details?.category ?? 'custom',
        description: details?.description ?? '',
        defaultColors: details?.colors ?? CUSTOM_DEFAULT_COLORS,
        Component: customComponent(id),
    };
}
export function getTemplate(id) {
    return templateRegistry.find((template) => template.id === id) ?? (isCustomTemplateId(id) ? customTemplate(id) : undefined);
}
