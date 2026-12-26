import React from 'react';
import './Card.css';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  onClick?: () => void;
  style?: React.CSSProperties;
  role?: React.AriaRole;
}

const Card: React.FC<CardProps> = ({ children, className = '', delay = 0, onClick, style, role }) => {
  const mergedStyle: React.CSSProperties | undefined = delay
    ? { animationDelay: `${delay}s`, ...style }
    : style;

  return (
    <div
      className={`cute-card ${className} ${onClick ? 'clickable' : ''}`}
      onClick={onClick}
      onKeyDown={onClick ? (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick();
        }
      } : undefined}
      role={role || (onClick ? 'button' : undefined)}
      tabIndex={onClick ? 0 : undefined}
      style={mergedStyle}
    >
      {children}
    </div>
  );
};

export default Card;
