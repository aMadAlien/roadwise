type DropdownProps<T extends string> = {
  label: string;
  placeholder: string;
  options: readonly T[];
  value: T | "";
  onSelect: (value: T | "") => void;
};

export default function Dropdown<T extends string>({ label, placeholder, options, value, onSelect }: DropdownProps<T>) {
  return (
    <label className="ins-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onSelect(options.find((option) => option === event.target.value) || "")}>
        <option value="">{placeholder}</option>
        {options.map((option) => <option value={option} key={option}>{option}</option>)}
      </select>
    </label>
  );
}