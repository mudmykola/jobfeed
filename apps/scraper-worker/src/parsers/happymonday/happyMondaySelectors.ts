export const happyMondaySelectors = {
  card: '.job_card[data-post-id]',
  titleLink: '.job_card__title a',
  companyLink: '.job_card_company span, .job_card_company',
  titleContainer: '.vacancies__search-item__titles',
  salary: '._jobsalary',
  remote: '._jobremote',
  location: '._joblocation',
  level: '._joblevel',
  snippet: '.vacancies__search-item__text',
  timing: '.job_timing',
  detailDescription: '.single-vacancy__text, [itemprop="description"]'
} as const;
