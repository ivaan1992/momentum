import { useState } from "react";

type FieldProps = {
  label: string;
  type: "text" | "email" | "password";
  value: string;
  autoComplete: string;
  hint?: string;
  onChange: (value: string) => void;
};

function Field({
  label,
  type,
  value,
  autoComplete,
  hint,
  onChange,
}: FieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <label className="font-medium">
        {label}
        <input
          type={visible ? "text" : type}
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          className={`mt-1.5 block h-13.5 w-full rounded-xl border-2 border-borde bg-transparent pl-3.5 text-lg font-normal outline-none focus:border-acento ${
            type === "password" ? "pr-22" : "pr-3.5"
          }`}
        />
      </label>
      {type === "password" && (
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? "Ocultar contraseña" : "Ver contraseña"}
          className="absolute top-7.5 right-0 h-13.5 cursor-pointer px-3.5 font-bold text-acento"
        >
          {visible ? "Ocultar" : "Ver"}
        </button>
      )}
      {hint && <p className="mt-1.5 text-sm text-suave">{hint}</p>}
    </div>
  );
}

export default Field;
