
export default function Button({ children, mode = "green", className, ...props }: { children?: React.ReactNode; className?: string; mode?: "green" | "green-light" | "gray" | "red" | "blue";[key: string]: any }) {
  return (
    <button className={`btn-standart btn-standart--${mode} ${className ?? ""}`} {...props}>
      {children}
    </button>
  );
}