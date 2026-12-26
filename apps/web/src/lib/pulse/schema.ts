export interface AnalyticsEventMap {
  page_viewed: {
    path: string;
    locale: 'uk' | 'en';
    theme: 'dark' | 'light';
    has_profile: boolean;
    has_workspace: boolean;
  };
  onboarding_step_completed: {
    step: 'tour_started' | 'tour_completed' | 'dismissed';
  };
  profile_saved: {
    core_skills_count: number;
    secondary_skills_count: number;
    active_shields_count: number;
    has_stop_words: boolean;
    source: 'preset' | 'cv' | 'custom';
  };
  cv_parsed: {
    extracted_skills_count: number;
  };
  job_opened: {
    source: string;
    match_score: number | null;
    had_salary: boolean;
    status: string;
  };
  job_saved: {
    source: string;
    intent: string | null;
    match_score: number | null;
  };
  job_applied: {
    source: string;
    match_score: number | null;
    had_salary: boolean;
    from_shortlist: boolean;
  };
  job_skipped: {
    source: string;
    reason: string | null;
    context: 'pre-apply' | 'post-apply';
  };
  job_skip_undone: {
    source: string;
  };
  feed_filtered: {
    trigger: 'preset' | 'search' | 'sidebar' | 'calendar' | 'shortlist' | 'reset';
    preset_id?: string;
    has_search: boolean;
    source_count: number;
    tag_count: number;
    day_selected: boolean;
  };
  feed_sync_triggered: {
    scope: 'all' | 'single';
    source?: string;
  };
  tracker_tab_viewed: {
    tab: string;
    period: string;
  };
  tracker_stage_moved: {
    from_status: string;
    to_status: string;
    source: string;
  };
  manual_job_created: {
    has_salary: boolean;
    status: string;
  };
  workspace_synced: {
    method: 'create' | 'attach' | 'magic_link_copy' | 'key_copy' | 'disconnect';
  };
  theme_toggled: {
    theme: 'dark' | 'light';
  };
  locale_switched: {
    locale: 'uk' | 'en';
  };
  author_modal_opened: {
    source: 'footer';
  };
  author_link_clicked: {
    target: 'cv' | 'linkedin' | 'telegram' | 'github' | 'repo';
    surface: 'footer' | 'modal';
  };
}

export type AnalyticsEventName = keyof AnalyticsEventMap;

/**
 * Повертає чистий шлях без query-параметрів (ніколи не передає `syncKey` чи пошукові запити в URL).
 */
export function sanitizePathForAnalytics(pathname: string): string {
  const trimmed = pathname.trim();
  if (!trimmed) return '/';
  const withoutQuery = trimmed.split(/[?#]/)[0] || '/';
  return withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
}
