import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

export type InstructorDropdownOption<T extends string> = {
  value: T;
  label: string;
};

type Props<T extends string> = {
  label?: string;
  placeholder: string;
  options: readonly InstructorDropdownOption<T>[];
  value: T | "";
  onChange: (value: T | "") => void;
  className?: string;
  allowEmpty?: boolean;
  disabled?: boolean;
  required?: boolean;
};

export function InstructorDropdown<T extends string>({
  label, placeholder, options, value, onChange, className = "", allowEmpty = true, disabled = false, required = false
}: Props<T>) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [invalid, setInvalid] = useState(false);
  const [popupStyle, setPopupStyle] = useState<CSSProperties>({});
  const items: InstructorDropdownOption<T | "">[] = [];
  if (allowEmpty) items.push({ value: "", label: placeholder });
  items.push(...options);
  const selected: InstructorDropdownOption<T | ""> = items.find((item) => item.value === value) || { value: "", label: placeholder };
  const portalTarget = rootRef.current?.closest(".ins-platform");

  function openMenu() {
    const selectedIndex = items.findIndex((item) => item.value === value);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }

  function selectOption(nextValue: T | "") {
    onChange(nextValue);
    setInvalid(false);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => (current + direction + items.length) % items.length);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      if (!open) openMenu();
      setActiveIndex(event.key === "Home" ? 0 : items.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!open) openMenu();
      else if (items[activeIndex]) selectOption(items[activeIndex].value);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "Tab" && open) {
      setOpen(false);
    }
  }

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const gap = 8;
    const viewportPadding = 12;
    const desiredHeight = Math.min(320, items.length * 44);
    const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
    const spaceAbove = rect.top - viewportPadding;
    const opensAbove = spaceBelow < desiredHeight && spaceAbove > spaceBelow;
    const availableHeight = Math.max(100, opensAbove ? spaceAbove : spaceBelow);
    const height = Math.min(desiredHeight, availableHeight);
    const width = Math.min(rect.width, window.innerWidth - viewportPadding * 2);
    const left = Math.max(viewportPadding, Math.min(rect.left, window.innerWidth - width - viewportPadding));
    setPopupStyle({
      position: "fixed",
      zIndex: 1000,
      top: opensAbove ? Math.max(viewportPadding, rect.top - height - gap) : rect.bottom + gap,
      left,
      width,
      maxHeight: height
    });
  }, [open, items.length]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !rootRef.current?.contains(target) && !popupRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const closeOnOutsideScroll = (event: Event) => {
      const target = event.target;
      if (target === window || (target instanceof Node &&
        !rootRef.current?.contains(target) && !popupRef.current?.contains(target))) {
        setOpen(false);
      }
    };
    const closeOnResize = () => setOpen(false);
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("scroll", closeOnOutsideScroll, true);
    window.addEventListener("resize", closeOnResize);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("scroll", closeOnOutsideScroll, true);
      window.removeEventListener("resize", closeOnResize);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const popup = popupRef.current;
    const option = popup?.children.item(activeIndex);
    if (!popup || !(option instanceof HTMLElement)) return;
    const popupBounds = popup.getBoundingClientRect();
    const optionBounds = option.getBoundingClientRect();
    if (optionBounds.top < popupBounds.top) popup.scrollTop -= popupBounds.top - optionBounds.top;
    else if (optionBounds.bottom > popupBounds.bottom) popup.scrollTop += optionBounds.bottom - popupBounds.bottom;
  }, [activeIndex, open]);

  return (
    <div ref={rootRef} className={`ins-field ins-dropdown-field ${className}${open ? " is-open" : ""}${invalid ? " is-invalid" : ""}`}>
      {label ? <label id={`${id}-label`} htmlFor={`${id}-trigger`}>{label}</label> : null}
      <button
        ref={triggerRef}
        id={`${id}-trigger`}
        className="ins-dropdown-trigger"
        type="button"
        role="combobox"
        aria-labelledby={`${id}-label ${id}-value`}
        aria-haspopup="listbox"
        aria-controls={`${id}-listbox`}
        aria-expanded={open}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-activedescendant={open ? `${id}-option-${activeIndex}` : undefined}
        disabled={disabled}
        onClick={() => open ? setOpen(false) : openMenu()}
        onKeyDown={handleKeyDown}
      >
        <span id={`${id}-value`} className={value ? "" : "is-placeholder"}>{selected.label}</span>
        <span className="ins-dropdown-arrow" aria-hidden="true" />
      </button>
      {required && <input
        className="ins-dropdown-validation"
        type="text"
        value={value}
        required
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const option = options.find((item) => item.value === event.target.value);
          if (option) onChange(option.value);
        }}
        onInvalid={(event) => {
          event.preventDefault();
          setInvalid(true);
          triggerRef.current?.focus();
        }}
      />}
      {open && portalTarget && createPortal(
        <div ref={popupRef} id={`${id}-listbox`} className="ins-dropdown-popup" role="listbox" style={popupStyle}>
          {items.map((item, index) => (
            <div
              id={`${id}-option-${index}`}
              className={`ins-dropdown-option${activeIndex === index ? " is-active" : ""}${item.value === value ? " is-selected" : ""}`}
              key={item.value || "__placeholder"}
              role="option"
              aria-selected={item.value === value}
              onMouseEnter={() => setActiveIndex(index)}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => selectOption(item.value)}
            >
              {item.label}
              {item.value === value && <span aria-hidden="true">✓</span>}
            </div>
          ))}
        </div>,
        portalTarget
      )}
    </div>
  );
}
