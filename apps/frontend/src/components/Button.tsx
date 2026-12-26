import React from 'react';
import './Button.css';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'purple' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  children: React.ReactNode;
}

const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading,
  disabled = false,
  children,
  className = '',
  ...props
}) => {
  const isDisabled = disabled || Boolean(isLoading);

  return (
    <button
      className={`btn btn-${variant} btn-${size} ${className}`}
      {...props}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
    >
      {isLoading ? <span className="btn-spinner" aria-hidden="true" /> : null}
      {children}
    </button>
  );
};

export default Button;
