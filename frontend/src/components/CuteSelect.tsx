import { useState, useRef, useEffect, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import './CuteSelect.css';

interface Option {
  value: string;
  label: string;
}

interface CuteSelectProps {
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  label?: string;
  className?: string;
  align?: 'left' | 'right';
  disabled?: boolean;
}

const CuteSelect: React.FC<CuteSelectProps> = ({ options, value, onChange, label, className = '', align = 'left', disabled = false }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const selectedOption = options.find((option) => option.value === value)
    || options[0]
    || { value: '', label: t('common.select_option', 'Select an option') };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setFocusedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && focusedIndex >= 0) {
      optionRefs.current[focusedIndex]?.focus();
    }
  }, [isOpen, focusedIndex]);

  const closeMenu = (restoreFocus = true) => {
    setIsOpen(false);
    setFocusedIndex(-1);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Escape') {
      closeMenu(false);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (options.length === 0) return;
      setIsOpen(true);
      const nextIndex = isOpen
        ? (event.key === 'ArrowDown' ? (selectedIndex + 1) % options.length : (selectedIndex - 1 + options.length) % options.length)
        : selectedIndex;
      setFocusedIndex(nextIndex);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setFocusedIndex(selectedIndex);
      } else {
        closeMenu(false);
      }
    }
  };

  const handleOptionKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setFocusedIndex((index + 1) % options.length);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setFocusedIndex((index - 1 + options.length) % options.length);
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      setFocusedIndex(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      setFocusedIndex(options.length - 1);
      return;
    }
    if (event.key === 'Tab') {
      closeMenu(false);
    }
  };

  return (
    <div className={`cute-select-container ${className}`} ref={containerRef}>
      {label && <label className="cute-select-label" htmlFor={listboxId}>{label}</label>}
      <button
        ref={triggerRef}
        id={listboxId}
        type="button"
        className={`cute-select-trigger ${isOpen ? 'open' : ''}`}
        onClick={() => {
          if (disabled) return;
          setIsOpen((open) => {
            const next = !open;
            setFocusedIndex(next ? selectedIndex : -1);
            return next;
          });
        }}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        disabled={disabled || options.length === 0}
      >
        <span>{selectedOption.label}</span>
        <ChevronDown size={20} className={`chevron ${isOpen ? 'rotate' : ''}`} />
      </button>

      {isOpen && (
        <div className={`cute-select-dropdown animate-pop align-${align}`} role="listbox" aria-labelledby={listboxId}>
          {options.map((option, index) => (
            <button
              ref={(el) => { optionRefs.current[index] = el; }}
              type="button"
              key={option.value}
              className={`cute-select-option ${value === option.value ? 'selected' : ''}`}
              onClick={() => {
                onChange(option.value);
                closeMenu(true);
              }}
              onKeyDown={(event) => handleOptionKeyDown(event, index)}
              role="option"
              aria-selected={value === option.value}
            >
              {option.label}
              {value === option.value && <span className="check">✨</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default CuteSelect;
