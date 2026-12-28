import { Button } from "@shared/ui/Button";
import { Text } from "@shared/ui/Text";
import classNames from "classnames";
import { useEffect, useRef, useState } from "react";

type Option<T> = {
  label: string;
  value: T;
};

type DropdownProps<T> = {
  options: Option<T>[];
  value?: T;
  onChange?: (value: T) => void;
  placeholder?: string;
  renderItem?: (option: Option<T>, isSelected: boolean) => React.ReactNode;
  renderLabel?: (selected?: Option<T>) => React.ReactNode;
  disabled?: boolean;
  optionDisabled?: boolean;
  block?: boolean;
  id?: string;
};

export function Dropdown<T>({
  options,
  value,
  onChange,
  placeholder = "Select...",
  renderItem,
  renderLabel,
  disabled,
  optionDisabled,
  block,
  id,
}: DropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [internalValue, setInternalValue] = useState<T | undefined>(value);
  const ref = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === (value ?? internalValue));

  const handleSelect = (val: T) => {
    if (value === undefined) {
      setInternalValue(val);
    }
    onChange?.(val);
    setOpen(false);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div
      ref={ref}
      className={classNames("relative", {
        "w-64": !block,
      })}
    >
      <Button
        variant="tertiary"
        size="large"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-3 py-2 rounded-md text-left"
        disabled={disabled}
        block={block}
        testId={id}
      >
        {renderLabel
          ? renderLabel(selected)
          : selected?.label || (
              <Text weight="medium" color="gray">
                {placeholder}
              </Text>
            )}
      </Button>
      {open && (
        <div
          data-dropdown-list
          className="absolute z-10 mt-1 w-full rounded-md border border-[#4462aa] bg-[#161e30] text-slate-100 shadow-lg max-h-60 overflow-auto"
        >
          {options.map((option, key) => {
            const isSelected = option.value === selected?.value;

            return (
              <div
                data-testid={option.value}
                data-selected={isSelected || undefined}
                key={key}
                onClick={() => handleSelect(option.value)}
                className={classNames(
                  `px-3 py-2 cursor-pointer hover:bg-white/8 ${
                    isSelected ? "bg-blue-500/20" : ""
                  }`,
                  { "cursor-not-allowed opacity-50": optionDisabled },
                )}
              >
                {renderItem ? renderItem(option, isSelected) : option.label}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
