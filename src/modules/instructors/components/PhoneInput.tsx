import { useLayoutEffect, useRef } from "react";

type PhoneInputProps = {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  autoComplete?: string;
};

const groupSizes = [2, 3, 2, 2];
const phonePattern = "\\+380\\s\\d{2}\\s\\d{3}\\s\\d{2}\\s\\d{2}";

function nationalDigits(value: string) {
  const digits = value.replace(/\D/g, "");
  const national = digits.startsWith("380") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
  return national.slice(0, 9);
}

function formatPhone(value: string) {
  const digits = nationalDigits(value);
  if (!digits) return "";
  let formatted = "+380";
  let offset = 0;
  for (const size of groupSizes) {
    const group = digits.slice(offset, offset + size);
    if (!group) break;
    formatted += ` ${group}`;
    offset += group.length;
    if (group.length < size) break;
  }
  return formatted;
}

export function PhoneInput({ value, onChange, required, autoComplete = "tel" }: PhoneInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const caretDigits = useRef<number | null>(null);
  const formatted = formatPhone(value);

  useLayoutEffect(() => {
    const input = inputRef.current;
    const digitCount = caretDigits.current;
    if (!input || digitCount === null) return;
    let position = 5;
    let seen = 0;
    for (let index = 5; index < formatted.length; index += 1) {
      if (/\d/.test(formatted[index])) {
        seen += 1;
        position = index + 1;
        if (seen === digitCount) {
          if (formatted[position] === " ") position += 1;
          break;
        }
      }
    }
    input.setSelectionRange(Math.min(position, formatted.length), Math.min(position, formatted.length));
    caretDigits.current = null;
  }, [formatted]);

  return <input
    ref={inputRef}
    type="tel"
    inputMode="tel"
    autoComplete={autoComplete}
    required={required}
    pattern={phonePattern}
    maxLength={17}
    value={formatted}
    placeholder="+380 96 123 45 56"
    onChange={(event) => {
      const input = event.currentTarget;
      const beforeCaret = input.value.slice(0, input.selectionStart ?? input.value.length);
      caretDigits.current = nationalDigits(beforeCaret).length;
      onChange(formatPhone(input.value));
    }}
  />;
}
