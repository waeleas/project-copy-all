import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { filterLookupItems, type LookupItem } from "@/lib/technician-manager";

type Props<T extends LookupItem> = {
  items: T[] | null | undefined;
  value: string;
  onChange: (id: string) => void;
  placeholder: string;
  ariaLabel: string;
  disabled?: boolean;
};

function itemLabel(item: LookupItem): string {
  return `${item.name ?? ""}${item.sap_number ? ` — ${item.sap_number}` : ""}`;
}

/** حقل اختيار يتيح الكتابة اليدوية للبحث بالاسم أو رقم SAP، مع الاختيار من السجلات المسجلة فقط. */
export function SearchableLookup<T extends LookupItem>({
  items,
  value,
  onChange,
  placeholder,
  ariaLabel,
  disabled,
}: Props<T>) {
  const selected = items?.find((item) => item.id === value);
  const [text, setText] = useState(selected ? itemLabel(selected) : "");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value && selected) setText(itemLabel(selected));
    if (!value && !open) setText("");
  }, [value, selected, open]);

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  const searchText = selected && text === itemLabel(selected) ? "" : text;
  const filtered = useMemo(() => filterLookupItems(items, searchText), [items, searchText]);
  const visible = filtered.slice(0, 100);

  function choose(item: T) {
    setText(itemLabel(item));
    onChange(item.id);
    setOpen(false);
  }

  return (
    <div ref={wrapRef} className="relative">
      <Input
        value={text}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={open}
        role="combobox"
        autoComplete="off"
        disabled={disabled}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          onChange("");
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && visible[0]) {
            event.preventDefault();
            choose(visible[0]);
          }
          if (event.key === "Escape") setOpen(false);
        }}
      />
      {open && !disabled && (
        <div className="absolute z-50 mt-1 max-h-72 w-full overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-lg">
          {visible.length === 0 ? (
            <p className="px-3 py-4 text-center text-sm text-muted-foreground">لا توجد نتائج مطابقة</p>
          ) : (
            visible.map((item) => (
              <button
                key={item.id}
                type="button"
                className="flex w-full items-center justify-between gap-3 rounded-sm px-3 py-2 text-right text-sm hover:bg-accent focus:bg-accent focus:outline-none"
                onClick={() => choose(item)}
              >
                <span className="min-w-0 break-words">{item.name}</span>
                {item.sap_number && <span dir="ltr" className="shrink-0 font-mono text-xs text-muted-foreground">{item.sap_number}</span>}
              </button>
            ))
          )}
          {filtered.length > visible.length && (
            <p className="border-t px-3 py-2 text-center text-xs text-muted-foreground">اكتب جزءًا من الاسم أو رقم SAP لتضييق النتائج</p>
          )}
        </div>
      )}
    </div>
  );
}
