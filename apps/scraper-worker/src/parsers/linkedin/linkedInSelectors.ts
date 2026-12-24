export const linkedInSelectors = {
  card: '.job-search-card[data-entity-urn], .base-search-card[data-entity-urn]',
  title: '.base-search-card__title',
  link: 'a.base-card__full-link',
  company: '.base-search-card__subtitle a, .base-search-card__subtitle',
  location: '.job-search-card__location',
  salary: '.job-search-card__salary-info',
  date: 'time.job-search-card__listdate, time.job-search-card__listdate--new, time[datetime]',
  detailDescription: '.show-more-less-html__markup, .description__text'
} as const;
