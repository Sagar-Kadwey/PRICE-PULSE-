import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, PackageOpen, X } from 'lucide-react';
import { CATEGORY_ICONS, getProductInitials } from '../../utils/format';

export type ButtonVariant = 'primary' | 'secondary' | 'olive' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  leftIcon,
  rightIcon,
  className = '',
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-teal focus-visible:ring-offset-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer';

  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-deep-teal text-white hover:bg-dark-forest shadow-sm',
    secondary: 'bg-light-grey text-dark-forest hover:bg-deep-teal/10',
    olive: 'bg-olive text-dark-forest hover:brightness-95 shadow-sm',
    ghost: 'bg-transparent text-dark-forest/80 hover:bg-light-grey hover:text-dark-forest',
    danger: 'bg-danger text-white hover:brightness-95 shadow-sm',
  };

  const sizes: Record<ButtonSize, string> = {
    sm: 'px-3.5 py-1.5 text-xs min-h-[34px]',
    md: 'px-5 py-2.5 text-sm min-h-[40px]',
    lg: 'px-6 py-3 text-sm min-h-[44px]',
  };

  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {leftIcon}
      <span>{children}</span>
      {rightIcon}
    </button>
  );
};

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'olive' | 'teal' | 'light' | 'ghost';
  label: string;
}

export const IconButton: React.FC<IconButtonProps> = ({
  variant = 'olive',
  label,
  className = '',
  children,
  ...props
}) => {
  const variants = {
    olive: 'bg-olive text-dark-forest hover:brightness-95 shadow-sm',
    teal: 'bg-deep-teal text-white hover:bg-dark-forest shadow-sm',
    light: 'bg-white/15 text-white hover:bg-white/25',
    ghost: 'bg-light-grey text-dark-forest hover:bg-deep-teal/10',
  };
  return (
    <button
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center w-10 h-10 rounded-full transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive focus-visible:ring-offset-2 disabled:opacity-45 cursor-pointer shrink-0 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export const Card: React.FC<{
  className?: string;
  children: React.ReactNode;
  hoverable?: boolean;
}> = ({ className = '', children, hoverable = false }) => (
  <div
    className={`pp-card p-5 sm:p-6 ${
      hoverable ? 'transition-transform duration-150 hover:-translate-y-0.5' : ''
    } ${className}`}
  >
    {children}
  </div>
);

export const KPICard: React.FC<{
  label: string;
  value: string;
  subtext?: string;
  accent?: 'teal' | 'danger' | 'amber' | 'emerald' | 'olive';
  badge?: React.ReactNode;
  onClick?: () => void;
}> = ({ label, value, subtext, accent = 'teal', badge, onClick }) => {
  const valueColors = {
    teal: 'text-deep-teal',
    danger: 'text-danger',
    amber: 'text-amber-brand',
    emerald: 'text-emerald-brand',
    olive: 'text-dark-forest',
  };
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`pp-card p-4 sm:p-5 text-left flex flex-col justify-between gap-2 w-full ${
        onClick
          ? 'cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-teal'
          : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-dark-forest/65 leading-snug">{label}</span>
        {badge}
      </div>
      <div className={`text-2xl font-extrabold tracking-tight tabular-nums ${valueColors[accent]}`}>
        {value}
      </div>
      {subtext && <p className="text-xs text-dark-forest/55 leading-snug">{subtext}</p>}
    </Wrapper>
  );
};

export const Chip: React.FC<{
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}> = ({ active = false, onClick, children, className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-teal ${
      active
        ? 'bg-deep-teal text-white'
        : 'bg-light-grey text-dark-forest/75 hover:bg-deep-teal/10 hover:text-deep-teal'
    } ${className}`}
  >
    {children}
  </button>
);

export const Tabs: React.FC<{
  items: { id: string; label: string; count?: number }[];
  activeId: string;
  onChange: (id: string) => void;
}> = ({ items, activeId, onChange }) => (
  <div
    role="tablist"
    className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-full bg-light-grey"
  >
    {items.map((item) => {
      const isActive = item.id === activeId;
      return (
        <button
          key={item.id}
          role="tab"
          aria-selected={isActive}
          type="button"
          onClick={() => onChange(item.id)}
          className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-deep-teal ${
            isActive
              ? 'bg-deep-teal text-white shadow-sm'
              : 'text-dark-forest/70 hover:text-dark-forest'
          }`}
        >
          {item.label}
          {item.count !== undefined && (
            <span
              className={`ml-1.5 text-xs tabular-nums ${
                isActive ? 'text-white/85' : 'text-dark-forest/50'
              }`}
            >
              ({item.count})
            </span>
          )}
        </button>
      );
    })}
  </div>
);

export const ProductTile: React.FC<{
  name: string;
  category: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ name, category, size = 'md' }) => {
  const icon = CATEGORY_ICONS[category] || '📦';
  const initials = getProductInitials(name);
  const dims =
    size === 'sm'
      ? 'w-10 h-10 rounded-xl text-xs'
      : size === 'lg'
      ? 'w-14 h-14 rounded-2xl text-base'
      : 'w-11 h-11 rounded-2xl text-xs';
  return (
    <div
      className={`${dims} bg-cream border border-deep-teal/8 flex flex-col items-center justify-center shrink-0 select-none`}
      aria-hidden="true"
    >
      <span className={size === 'lg' ? 'text-xl leading-none' : 'text-base leading-none'}>{icon}</span>
      <span className="text-[10px] font-bold text-deep-teal/70 tracking-tight mt-0.5">{initials}</span>
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidthClass = 'max-w-lg', children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-dark-forest/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} bg-white rounded-[24px] pp-shadow-float overflow-hidden max-h-[90vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-light-grey">
          <div>
            <h2 className="text-lg font-bold text-dark-forest">{title}</h2>
            {subtitle && <p className="text-xs text-dark-forest/60 mt-1">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-full bg-light-grey text-dark-forest/70 hover:text-dark-forest flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, widthClass = 'md:max-w-xl', children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-dark-forest/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${widthClass} bg-cream h-full flex flex-col pp-shadow-float md:rounded-l-[28px] overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 bg-deep-teal text-white shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-bold truncate">{title}</h2>
            {subtitle && <p className="text-xs text-white/75 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}> = ({ title, description, actionLabel, onAction, secondaryLabel, onSecondary }) => (
  <Card className="flex flex-col items-center justify-center text-center py-12 px-6">
    <div className="w-14 h-14 rounded-2xl bg-cream flex items-center justify-center text-deep-teal mb-4">
      <PackageOpen className="w-7 h-7" />
    </div>
    <h3 className="text-lg font-bold text-dark-forest">{title}</h3>
    <p className="text-sm text-dark-forest/65 max-w-md mt-2 leading-relaxed">{description}</p>
    <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
      {actionLabel && onAction && (
        <Button variant="primary" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
      {secondaryLabel && onSecondary && (
        <Button variant="secondary" onClick={onSecondary}>
          {secondaryLabel}
        </Button>
      )}
    </div>
  </Card>
);

export const ErrorState: React.FC<{
  title: string;
  description: string;
  onRetry?: () => void;
}> = ({ title, description, onRetry }) => (
  <Card className="border border-danger/25 bg-danger/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
    <div className="flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-danger shrink-0 mt-0.5" />
      <div>
        <h3 className="text-sm font-bold text-dark-forest">{title}</h3>
        <p className="text-xs text-dark-forest/70 mt-1">{description}</p>
      </div>
    </div>
    {onRetry && (
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Try again
      </Button>
    )}
  </Card>
);

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = 'h-24 w-full' }) => (
  <div className={`animate-pulse rounded-[20px] bg-light-grey ${className}`} aria-hidden="true" />
);

export interface ToastMessage {
  id: string;
  tone: 'success' | 'warning' | 'error' | 'info';
  text: string;
}

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-brand shrink-0" />
          ) : toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-danger shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-amber-brand shrink-0" />
          );
        return (
          <div
            key={toast.id}
            className="bg-dark-forest text-white px-4 py-3 rounded-2xl pp-shadow-float flex items-center justify-between gap-3 text-sm"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {icon}
              <span className="leading-snug">{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-white/60 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
