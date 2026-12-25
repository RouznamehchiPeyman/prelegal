import { createContext, type ReactNode, useContext } from "react";
import type { FieldKey, FormErrors, NdaForm } from "@/lib/form";

interface FormContextValue {
  form: NdaForm;
  errors: FormErrors;
  setField: (key: FieldKey, value: string) => void;
}

const FormContext = createContext<FormContextValue | null>(null);
export const FormProvider = FormContext.Provider;

function useField(name: FieldKey) {
  const context = useContext(FormContext);
  if (!context) throw new Error("Form fields must be inside a FormProvider");
  const error = context.errors[name];
  return {
    value: context.form[name] as string,
    error,
    set: (value: string) => context.setField(name, value),
    /**
     * Attributes shared by every control. There is no `name`, so the browser
     * can never put what was typed in a URL by submitting the form itself.
     */
    control: {
      id: name,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": error ? `${name}-error` : undefined,
    },
  };
}

function ErrorMessage({ name, error }: { name: FieldKey; error?: string }) {
  return error ? (
    <p className="error" id={`${name}-error`}>
      {error}
    </p>
  ) : null;
}

interface FieldProps {
  name: FieldKey;
  label: string;
}

interface TextFieldProps extends FieldProps {
  type?: "text" | "date";
  /** Show a multi-line box with this many rows. */
  rows?: number;
  placeholder?: string;
  /** Earliest and latest dates offered by a date input. */
  min?: string;
  max?: string;
  optional?: boolean;
  /** Extra control shown beside the input. */
  action?: ReactNode;
}

export function TextField({
  name,
  label,
  type = "text",
  rows,
  placeholder,
  min,
  max,
  optional,
  action,
}: TextFieldProps) {
  const { value, error, set, control } = useField(name);
  return (
    <div className="field">
      <label htmlFor={name}>
        {label}
        {optional && <span className="optional"> (optional)</span>}
      </label>
      <div className="control">
        {rows ? (
          <textarea
            {...control}
            rows={rows}
            placeholder={placeholder}
            value={value}
            onChange={(e) => set(e.target.value)}
          />
        ) : (
          <input
            {...control}
            type={type}
            min={min}
            max={max}
            placeholder={placeholder}
            autoComplete="off"
            value={value}
            onChange={(e) => set(e.target.value)}
          />
        )}
        {action}
      </div>
      <ErrorMessage name={name} error={error} />
    </div>
  );
}

export function SelectField({
  name,
  label,
  options,
}: FieldProps & { options: string[] }) {
  const { value, error, set, control } = useField(name);
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <select {...control} value={value} onChange={(e) => set(e.target.value)}>
        <option value="">Choose a state</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <ErrorMessage name={name} error={error} />
    </div>
  );
}

/** Choose between a number of years and an open-ended term. */
export function TermField({
  name,
  yearsName,
  label,
  yearsOption,
  openOption,
}: {
  name: "mndaTerm" | "confidentialityTerm";
  yearsName: "mndaTermYears" | "confidentialityYears";
  label: string;
  yearsOption: { value: string; label: string };
  openOption: { value: string; label: string };
}) {
  const term = useField(name);
  const years = useField(yearsName);
  const radio = (option: { value: string; label: string }) => (
    <label>
      <input
        type="radio"
        name={name}
        value={option.value}
        checked={term.value === option.value}
        onChange={() => term.set(option.value)}
      />
      {option.label}
    </label>
  );
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="choice">
        {radio(yearsOption)}
        <input
          {...years.control}
          className="years"
          type="text"
          inputMode="numeric"
          aria-label={`${label}: number of years`}
          disabled={term.value !== yearsOption.value}
          value={years.value}
          onChange={(e) => years.set(e.target.value)}
        />
        <span>year(s) from the effective date</span>
      </div>
      <div className="choice">{radio(openOption)}</div>
      <ErrorMessage name={yearsName} error={years.error} />
    </fieldset>
  );
}
