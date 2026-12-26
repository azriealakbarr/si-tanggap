"use client";

import { Check, ChevronDown } from "lucide-react";
import { Select } from "radix-ui";

interface Option {
  value: string;
  label: string;
}

/** House select on Radix: same keyboard behaviour everywhere, styled by the design tokens. */
export function SelectField({
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
  className = "",
  ...aria
}: {
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
  /** Shown while value is empty. */
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  "aria-controls"?: string;
  "aria-label"?: string;
}) {
  return (
    <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
      <Select.Trigger className={`select-trigger ${className}`} {...aria}>
        <span className="min-w-0 truncate">
          <Select.Value placeholder={placeholder} />
        </span>
        <Select.Icon>
          <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="select-menu" position="popper" sideOffset={6} collisionPadding={12}>
          <Select.Viewport className="p-1">
            {options.map((option) => (
              <Select.Item key={option.value} value={option.value} className="select-item">
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator>
                  <Check className="h-4 w-4" aria-hidden="true" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
