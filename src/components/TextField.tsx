import React from "react";
import "./TextField.css";

interface TextFieldProps {
  placeholder?: string;
  onChange: React.ChangeEventHandler<HTMLInputElement>;
  value?: string;
  id?: string;
}

function LargeTextField({
  placeholder,
  onChange,
  value,
  id
}: TextFieldProps) {
  return (
    <input
      className="large-text-field"
      placeholder={placeholder}
      onChange={onChange}
      type="text"
      value={value}
      id={id}
    />
  );
}

export default LargeTextField;