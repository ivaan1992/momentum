import { useState } from "react";

type FieldProps = {
  label: string;
  type: "text" | "email" | "password";
  value: string;
  autoComplete: string;
  onChange: (value: string) => void;
};

function Field({ label, type, value, autoComplete, onChange }: FieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label className="font-medium">
        {label}
        <input
          type={visible ? "text" : type}
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          className="mt-1.5 block h-14 w-full rounded-xl border-2 border-borde px-3.5 text-lg font-normal outline-none focus:border-acento"
        />
      </label>
      {type === "password" && (
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          className="cursor-pointer py-2 text-acento"
        >
          {visible ? "Ocultar contraseña" : "Ver contraseña"}
        </button>
      )}
    </div>
  );
}

export default Field;
