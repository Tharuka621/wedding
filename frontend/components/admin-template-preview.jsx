'use client';
import Link from 'next/link';
import { CustomTemplateFrame } from '@/components/templates/custom-template-frame';
import { CUSTOM_TEMPLATE_SAMPLE } from '@/lib/custom-template-render';

export function AdminTemplatePreview({ template }) {
  return (
    <>
      <Link href="/admin/templates" className="text-sm text-[var(--iv-maroon)]">← Templates</Link>
      <h1 className="mt-2 text-3xl">{template.name}</h1>
      <p className="mb-4 mt-1 text-sm text-stone-600">Preview with sample details. Guests see the RSVP panel beside this design.</p>
      <div className="overflow-hidden rounded-xl border bg-white">
        <CustomTemplateFrame templateId={template.id} {...CUSTOM_TEMPLATE_SAMPLE} guestName="Nimal" colors={template.colors}/>
      </div>
    </>
  );
}
