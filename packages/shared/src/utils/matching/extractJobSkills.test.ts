import { describe, expect, it } from 'vitest';
import { extractJobSkills } from './extractJobSkills.ts';

describe('extractJobSkills', () => {
  it('detects skill aliases such as VueJS, TailwindCSS, and NextJS', () => {
    const skills = extractJobSkills({
      title: 'Senior Frontend Engineer (VueJS)',
      descriptionSnippet: 'Building storefront UI with TailwindCSS and NextJS',
      fullDescription: null,
      tags: []
    });

    expect(skills).toEqual(expect.arrayContaining(['Vue', 'Tailwind', 'Next.js']));
  });

  it('scans up to 4000 characters of fullDescription', () => {
    const padding = 'a '.repeat(800); // ~1600 chars, well past the old 900-char limit
    const skills = extractJobSkills({
      title: 'Frontend Developer',
      descriptionSnippet: 'Modern web stack',
      fullDescription: `${padding} Required experience with TypeScript and NuxtJS.`,
      tags: []
    });

    expect(skills).toEqual(expect.arrayContaining(['TypeScript', 'Nuxt']));
  });
});
