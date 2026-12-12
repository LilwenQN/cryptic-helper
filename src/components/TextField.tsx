import React from "react";
import "./TextField.css";

interface TextFieldProps {
  placeholder?: string;
  onChange: React.ChangeEventHandler<HTMLInputElement>;
  value?: string;
  type?: string
  id?: string;
}

function LargeTextField({
  placeholder,
  onChange,
  value,
  type,
  id
}: TextFieldProps) {
  return (
    <input
      className="large-text-field"
      placeholder={placeholder}
      onChange={onChange}
      type={type ?? "text"}
      value={value}
      id={id}
    />
  );
}

export default LargeTextField;