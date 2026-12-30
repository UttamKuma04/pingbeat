// Choices kept in this browser only. Settings writes them, the monitors page
// reads them.
const VIEW = 'pinbeat_dashboard_view'
const REFRESH = 'pinbeat_pref_refresh_interval'
const NOTIFY = 'pinbeat_pref_notifications'

export const VIEWS = [['list', 'List'], ['grid', 'Grid'], ['compact', 'Compact']]
export const REFRESH_CHOICES = [15, 30, 60, 120, 300]

export function readPreferences() {
  const view = localStorage.getItem(VIEW)
  const refresh = Number(localStorage.getItem(REFRESH))
  return {
    view: VIEWS.some(([key]) => key === view) ? view : 'list',
    refresh: REFRESH_CHOICES.includes(refresh) ? refresh : 30,
    notify: localStorage.getItem(NOTIFY) !== 'false',
  }
}

export function savePreference(name, value) {
  localStorage.setItem({ view: VIEW, refresh: REFRESH, notify: NOTIFY }[name], String(value))
}

export function notificationPermission() {
  return 'Notification' in window ? Notification.permission : 'unsupported'
}
