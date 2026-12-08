import React from 'react';
import { haptics } from '../../utils/haptics';

/**
 * Yagona premium tugma (docs/premium-ux-senariy.md, 2-bo'lim).
 *
 *   <Button variant="primary" size="md" loading={m.isPending} icon={Check}>Tasdiqlash</Button>
 *   <Button variant="ghost" size="icon" icon={X} label="Yopish" onClick={onClose} />
 *
 * variant: primary | secondary | ghost | danger | danger-soft | success | link
 * size:    sm (32) | md (40) | lg (48) | xl (56) | icon (40×40) | icon-sm (32×32)
 *
 * - loading: spinner, tugma bloklanadi, kengligi o'zgarmaydi
 * - icon-only tugmada `label` majburiy (aria-label + title bo'ladi)
 * - default type="button" (forma ichida tasodifiy submit bo'lmaydi)
 * - haptic: 'light' | 'medium' | 'success' | 'warning' | 'delete' | false
 */
const Spinner = () => (
  <span className="ui-btn__spinner" aria-hidden="true" />
);

const Button = ({
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  fullWidth = false,
  icon: Icon,
  iconRight: IconRight,
  label,
  haptic,
  className = '',
  children,
  onClick,
  ref,
  ...rest
}) => {
  const isIconOnly = !children && (size === 'icon' || size === 'icon-sm');
  if (import.meta.env.DEV && isIconOnly && !label && !rest['aria-label']) {
    console.warn('[Button] Faqat ikonkali tugmaga `label` bering (accessibility).');
  }

  const hapticKind = haptic ?? (variant === 'danger' ? 'delete' : variant === 'ghost' || variant === 'link' ? false : 'light');

  const handleClick = (e) => {
    if (loading || disabled) {
      e.preventDefault();
      return;
    }
    if (hapticKind && haptics[hapticKind]) haptics[hapticKind]();
    onClick?.(e);
  };

  const iconSize = size === 'sm' || size === 'icon-sm' ? 'w-3.5 h-3.5' : size === 'lg' || size === 'xl' ? 'w-[18px] h-[18px]' : 'w-4 h-4';

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={label || rest['aria-label']}
      title={rest.title ?? (isIconOnly ? label : undefined)}
      onClick={handleClick}
      className={[
        'ui-btn',
        `ui-btn--${variant}`,
        `ui-btn--${size}`,
        fullWidth ? 'w-full' : '',
        loading ? 'is-loading' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {loading && <Spinner />}
      <span className="ui-btn__content">
        {Icon && <Icon className={iconSize} strokeWidth={2} />}
        {children}
        {IconRight && <IconRight className={iconSize} strokeWidth={2} />}
      </span>
    </button>
  );
};

export default Button;
