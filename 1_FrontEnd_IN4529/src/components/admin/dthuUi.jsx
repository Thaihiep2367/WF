// ============================================================================
// dthuUi.jsx — Bộ Component UI chuẩn DThU Kit (@dthu/ui 0.2.0)
// Nguồn Design System: https://dthu-kit.anhdev99.com/components & /r/theme.json
// Tương thích 100% React 18, WCAG AA, Light/Dark Tokens & Touch 40px+
// ============================================================================
import React from 'react';

function cx(...parts) {
  return parts.filter(Boolean).join(' ');
}

/** Button chuẩn DThU Kit (`do-btn` family: default/primary, outline, ghost, destructive, success, link) */
export function DthuButton({
  variant = 'default',
  size = 'default',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const variantClass = {
    default: 'adm-btn--primary',
    primary: 'adm-btn--primary',
    outline: 'adm-btn--secondary',
    secondary: 'adm-btn--secondary',
    ghost: 'adm-btn--ghost',
    destructive: 'adm-btn--danger-solid',
    danger: 'adm-btn--danger',
    success: 'adm-btn--success',
    link: 'dthu-btn--link',
  }[variant] || 'adm-btn--primary';

  const sizeClass = {
    default: '',
    sm: 'adm-btn--sm',
    xs: 'dthu-btn--xs',
    icon: 'adm-icon-btn',
  }[size] || '';

  return (
    <button
      type={type}
      data-slot="button"
      className={cx(size === 'icon' ? sizeClass : 'adm-btn', size !== 'icon' && variantClass, size !== 'icon' && sizeClass, className)}
      {...props}
    >
      {children}
    </button>
  );
}

/** Card chuẩn DThU Kit (`kw--the`: radius 12px, 1px soft border, elevation #0b2e4a) */
export function DthuCard({ className = '', children, ...props }) {
  return (
    <div data-slot="card" className={cx('adm-card dthu-card', className)} {...props}>
      {children}
    </div>
  );
}

export function DthuCardHeader({ className = '', children, ...props }) {
  return (
    <div data-slot="card-header" className={cx('adm-card-head dthu-card-header', className)} {...props}>
      {children}
    </div>
  );
}

export function DthuCardTitle({ className = '', children, ...props }) {
  return (
    <h3 data-slot="card-title" className={cx('adm-card-title dthu-card-title', className)} {...props}>
      {children}
    </h3>
  );
}

export function DthuCardDescription({ className = '', children, ...props }) {
  return (
    <p data-slot="card-description" className={cx('adm-card-sub dthu-card-desc', className)} {...props}>
      {children}
    </p>
  );
}

export function DthuCardContent({ className = '', children, ...props }) {
  return (
    <div data-slot="card-content" className={cx('dthu-card-content', className)} {...props}>
      {children}
    </div>
  );
}

/** StatTile chuẩn DThU Dashboard KPI */
export function DthuStatTile({
  label,
  value,
  sub,
  icon,
  tone = 'blue', // 'blue' | 'green' | 'amber' | 'red' | 'purple'
  className = '',
}) {
  return (
    <div data-slot="stat-tile" className={cx('adm-kpi-card dthu-stat-tile', `is-tone-${tone}`, className)}>
      <div className="adm-kpi-top">
        <span className="adm-kpi-label">{label}</span>
        {icon && <span className={cx('adm-kpi-icon', `is-${tone}`)}>{icon}</span>}
      </div>
      <div className="adm-kpi-value">{value}</div>
      {sub && <div className="adm-kpi-sub">{sub}</div>}
    </div>
  );
}

/** Badge chuẩn DThU Kit */
export function DthuBadge({
  variant = 'default', // 'default' | 'online' | 'offline' | 'banned' | 'amber' | 'info'
  dot = false,
  className = '',
  children,
  ...props
}) {
  const map = {
    default: 'adm-badge--info',
    info: 'adm-badge--info',
    online: 'adm-badge--online',
    success: 'adm-badge--online',
    offline: 'adm-badge--offline',
    secondary: 'adm-badge--offline',
    banned: 'adm-badge--banned',
    destructive: 'adm-badge--banned',
    amber: 'adm-badge--amber',
    warning: 'adm-badge--amber',
  };
  return (
    <span data-slot="badge" className={cx('adm-badge', map[variant] || 'adm-badge--info', className)} {...props}>
      {dot && <span className="adm-dot" />}
      {children}
    </span>
  );
}

/** Alert row chuẩn DThU Kit */
export function DthuAlert({
  level = 'ok', // 'ok' | 'warn' | 'danger' | 'info'
  title,
  desc,
  action,
  className = '',
}) {
  return (
    <div data-slot="alert" className={cx('adm-alert-row', `is-${level}`, className)}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontWeight: 600, fontSize: 13.2 }}>{title}</div>
        {desc && <div className="adm-cell-sub" style={{ marginTop: 2 }}>{desc}</div>}
      </div>
      {action}
    </div>
  );
}

/** PageHeader chuẩn DThU Kit */
export function DthuPageHeader({ title, description, actions }) {
  return (
    <div data-slot="page-header" className="adm-page-head">
      <div>
        <h2 className="adm-page-title">{title}</h2>
        {description && <p className="adm-page-desc">{description}</p>}
      </div>
      {actions && <div className="adm-toolbar-group">{actions}</div>}
    </div>
  );
}

/** EmptyState chuẩn DThU Kit */
export function DthuEmptyState({ message, action, compact = false }) {
  return (
    <div data-slot="empty-state" className="adm-empty" style={compact ? { padding: '18px 10px' } : undefined}>
      <span>{message}</span>
      {action}
    </div>
  );
}

/** Nút chuyển Sáng / Tối chuẩn DThU Kit */
export function DthuThemeToggle({ dark, onToggle }) {
  return (
    <button
      type="button"
      className="adm-icon-btn"
      onClick={onToggle}
      title={dark ? 'Chuyển sang giao diện Sáng (DThU Light)' : 'Chuyển sang giao diện Tối (DThU Dark)'}
      aria-label="Chuyển giao diện Sáng / Tối"
    >
      {dark ? (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}
