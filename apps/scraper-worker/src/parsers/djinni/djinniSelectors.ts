export const djinniSelectors = {
  card: 'div.job-item[id^="job-item-"], li.list-jobs__item, [data-job-id]',
  headerLink: 'a.job_item__header-link, .job-item__title-link, a.job-list-item__link, h3 a',
  title: '.job-item__position, .job-item__title-link, a.job-list-item__link, h2, h3 a',
  company: 'header .text-secondary.fw-medium, .job-item__company-link, .job-list-item__company, [data-company]',
  salary: '.text-success, .public-salary-item, .job-item__salary, [data-salary]',
  meta: '.fw-medium.text-gray-800, .job-item__meta, .job-list-item__job-info',
  location: '.location-text, [data-location]',
  tags: '.job-item__tags .badge-job-tag, .job-item__tags a, .job-item__tag, .badge-tag',
  fullDescription: '.js-original-text, .job-item__description, .job-list-item__description',
  snippet: '.js-truncated-text, .job-item__description, .job-list-item__description, p.description',
  dateTooltip: 'span[data-bs-toggle="tooltip"][title*=":"]'
} as const;
