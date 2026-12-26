export type AuthorLinkTarget = 'cv' | 'linkedin' | 'telegram' | 'github' | 'repo';

export interface AuthorProfileConfig {
  readonly nameUk: string;
  readonly nameEn: string;
  readonly initials: string;
  readonly websiteUrl: string;
  readonly websiteLabel: string;
  readonly linkedinUrl: string;
  readonly linkedinHandle: string;
  readonly telegramUrl: string;
  readonly telegramHandle: string;
  readonly githubUrl: string;
  readonly githubHandle: string;
  readonly repoUrl: string;
  readonly openToWork: boolean;
}

export const AUTHOR_PROFILE: AuthorProfileConfig = {
  nameUk: 'Микола Мудь',
  nameEn: 'Mykola Mudd',
  initials: 'MM',
  websiteUrl: 'https://mykolamud.pp.ua/',
  websiteLabel: 'mykolamud.pp.ua',
  linkedinUrl: 'https://www.linkedin.com/in/mud-developer/',
  linkedinHandle: 'in/mud-developer',
  telegramUrl: 'https://t.me/mud_web_dev',
  telegramHandle: '@mud_web_dev',
  githubUrl: 'https://github.com/mudmykola',
  githubHandle: '@mudmykola',
  repoUrl: 'https://github.com/mudmykola/jobfeed',
  openToWork: true
};
