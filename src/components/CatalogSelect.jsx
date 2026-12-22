import { useEffect, useRef, useState } from 'react';

/*
  Доступный выпадающий список (combobox + listbox) в стиле макетов.
  options: [{ value, label }]. Фокус остаётся на кнопке, активный пункт — aria-activedescendant.
*/
export default function CatalogSelect({
  id,
  value,
  options,
  onChange,
  describedBy,
  ariaLabel,
  disabled = false,
  placeholder = 'Выберите',
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [side, setSide] = useState('below');
  const [maxHeight, setMaxHeight] = useState(300);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);

  const listId = `${id}-options`;
  const selectedIndex = Math.max(0, options.findIndex((opt) => opt.value === value));
  const selected = options[selectedIndex] || options[0];

  const openMenu = () => {
    if (disabled || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const wanted = Math.min(300, options.length * 46 + 12);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const useAbove = spaceBelow < wanted && spaceAbove > spaceBelow;
    setSide(useAbove ? 'above' : 'below');
    setMaxHeight(Math.max(120, Math.min(300, useAbove ? spaceAbove : spaceBelow)));
    setActiveIndex(selectedIndex);
    setOpen(true);
  };

  const choose = (option) => {
    if (!option) return;
    onChange(option.value);
    setOpen(false);
    if (triggerRef.current) triggerRef.current.focus();
  };

  useEffect(() => {
    if (!open) return undefined;
    const node = document.getElementById(`${listId}-${activeIndex}`);
    if (node && typeof node.scrollIntoView === 'function') node.scrollIntoView({ block: 'nearest' });
    return undefined;
  }, [open, activeIndex, listId]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const handleResize = () => setOpen(false);
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('resize', handleResize);
    };
  }, [open]);

  const handleKeyDown = (event) => {
    if (disabled) return;
    const { key } = event;
    if (!open) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
        event.preventDefault();
        openMenu();
      }
      return;
    }
    if (key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(options.length - 1, index + 1));
    } else if (key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(0, index - 1));
    } else if (key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (key === 'End') {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      choose(options[activeIndex] || selected);
    } else if (key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    } else if (key === 'Tab') {
      setOpen(false);
    } else if (key.length === 1) {
      const char = key.toLowerCase();
      for (let step = 0; step < options.length; step += 1) {
        const index = (activeIndex + 1 + step) % options.length;
        if (String(options[index].label).toLowerCase().startsWith(char)) {
          setActiveIndex(index);
          break;
        }
      }
    }
  };

  return (
    <div className="catalog-select" ref={rootRef}>
      <button
        type="button"
        ref={triggerRef}
        className="catalog-select__trigger"
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        aria-describedby={describedBy}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span>{selected ? selected.label : placeholder}</span>
        <svg aria-hidden="true">
          <use href="#i-chevron" />
        </svg>
      </button>

      {open && (
        <ul
          className="catalog-select__menu"
          id={listId}
          role="listbox"
          aria-labelledby={ariaLabel ? undefined : id}
          aria-label={ariaLabel}
          data-side={side}
          style={{ maxHeight: `${maxHeight}px` }}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            return (
              <li
                key={String(option.value)}
                id={`${listId}-${index}`}
                className="catalog-select__option"
                role="option"
                aria-selected={isSelected}
                data-active={index === activeIndex ? 'true' : undefined}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
                onMouseEnter={() => setActiveIndex(index)}
              >
                <span>{option.label}</span>
                {isSelected && (
                  <svg aria-hidden="true">
                    <use href="#i-check" />
                  </svg>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
