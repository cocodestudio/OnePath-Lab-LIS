"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import AltArrowDownLinear from "@icons-d2/react/icons/alt-arrow-down-linear";
import CheckLinear from "@icons-d2/react/icons/check-linear";
import CloseLinear from "@icons-d2/react/icons/close-linear";
import AddCircleLinear from "@icons-d2/react/icons/add-circle-linear";
import MagnifierLinear from "@icons-d2/react/icons/magnifier-linear";
import { cn } from "@/lib/utils";
import {
  filterComboboxOptions,
  hasExactComboboxMatch,
  normalizeComboboxOptions,
} from "@/lib/combobox-utils";

export interface SearchableComboboxProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  allowCustomValue?: boolean;
  emptyText?: string;
  onCreateNew?: (initialQuery: string) => void;
  createNewLabel?: string;
  className?: string;
  inputClassName?: string;
}

export function SearchableCombobox({
  id,
  value,
  onChange,
  options,
  placeholder = "Search or select...",
  disabled = false,
  error = false,
  allowCustomValue = false,
  emptyText = "No matching options found",
  onCreateNew,
  createNewLabel = "Add New",
  className,
  inputClassName,
}: SearchableComboboxProps) {
  const reactId = React.useId();
  const listboxId = `${id || "combobox"}-listbox-${reactId}`;

  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [inputText, setInputText] = useState(value || "");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [dropdownRect, setDropdownRect] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
    maxHeight: number;
  }>({ top: 0, left: 0, width: 240, openUpward: false, maxHeight: 260 });

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const selectAllOnNextMouseUpRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Keep visible text in sync when controlled value changes externally while closed
  useEffect(() => {
    if (!isOpen) {
      setInputText(value || "");
      setIsFiltering(false);
    }
  }, [value, isOpen]);

  const cleanOptions = useMemo(
    () => normalizeComboboxOptions(options, value),
    [options, value]
  );

  const filteredOptions = useMemo(
    () => filterComboboxOptions(cleanOptions, inputText, isFiltering),
    [cleanOptions, inputText, isFiltering]
  );

  const trimmedQuery = inputText.trim();
  const showCustomUseRow =
    isFiltering &&
    allowCustomValue &&
    trimmedQuery.length > 0 &&
    !hasExactComboboxMatch(cleanOptions, trimmedQuery);

  const showCreateRow =
    Boolean(onCreateNew) &&
    isFiltering &&
    trimmedQuery.length > 0 &&
    !hasExactComboboxMatch(cleanOptions, trimmedQuery);

  const updatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const viewportH = window.innerHeight || 768;
    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 210 && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(150, Math.min(264, availableSpace));

    setDropdownRect({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left: rect.left,
      width: Math.max(rect.width, 220),
      openUpward,
      maxHeight,
    });
  }, []);

  const closeMenu = useCallback(
    (revertText = true) => {
      setIsOpen(false);
      setIsFiltering(false);
      setHighlightedIndex(-1);
      if (revertText) {
        setInputText(value || "");
      }
    },
    [value]
  );

  const openMenu = useCallback(() => {
    if (disabled) return;
    updatePosition();
    setIsOpen(true);
    setIsFiltering(false);
    setInputText(value || "");
    const selectedIdx = cleanOptions.findIndex(
      (opt) => opt.toLowerCase() === (value || "").trim().toLowerCase()
    );
    setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : 0);
  }, [disabled, updatePosition, value, cleanOptions]);

  // Reposition portal on viewport scroll/resize while open
  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const handleReposition = () => updatePosition();
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [isOpen, updatePosition]);

  // Close when clicking/tapping outside container and portal menu
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (containerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      closeMenu(true);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [isOpen, closeMenu]);

  // Auto-scroll highlighted keyboard option into view
  useEffect(() => {
    if (!isOpen || highlightedIndex < 0 || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-combo-index="${highlightedIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex, isOpen]);

  const handleSelectOption = (nextVal: string) => {
    const cleanVal = nextVal.trim();
    onChange(cleanVal);
    setInputText(cleanVal);
    closeMenu(false);
    inputRef.current?.blur();
  };

  const handleInputFocus = () => {
    if (disabled) return;
    if (!isOpen) {
      openMenu();
      selectAllOnNextMouseUpRef.current = true;
      requestAnimationFrame(() => {
        try {
          inputRef.current?.select();
        } catch {}
      });
    }
  };

  const handleInputMouseUp = (e: React.MouseEvent<HTMLInputElement>) => {
    if (selectAllOnNextMouseUpRef.current) {
      e.preventDefault();
      selectAllOnNextMouseUpRef.current = false;
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setInputText(next);
    setIsFiltering(true);
    if (!isOpen) {
      updatePosition();
      setIsOpen(true);
    }
    setHighlightedIndex(0);
  };

  const handleClearSearch = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    setInputText("");
    setIsFiltering(true);
    setHighlightedIndex(0);
    if (!isOpen) {
      updatePosition();
      setIsOpen(true);
    }
    inputRef.current?.focus();
  };

  const handleToggleChevron = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    if (isOpen) {
      closeMenu(true);
    } else {
      inputRef.current?.focus();
    }
  };

  const totalActionItems =
    filteredOptions.length + (showCustomUseRow ? 1 : 0);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        openMenu();
        return;
      }
      if (totalActionItems > 0) {
        setHighlightedIndex((prev) => (prev + 1) % totalActionItems);
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!isOpen) {
        openMenu();
        return;
      }
      if (totalActionItems > 0) {
        setHighlightedIndex((prev) =>
          prev <= 0 ? totalActionItems - 1 : prev - 1
        );
      }
      return;
    }

    if (e.key === "Enter") {
      if (!isOpen) return;
      e.preventDefault();
      if (
        highlightedIndex >= 0 &&
        highlightedIndex < filteredOptions.length
      ) {
        handleSelectOption(filteredOptions[highlightedIndex]);
      } else if (
        showCustomUseRow &&
        (highlightedIndex === filteredOptions.length ||
          filteredOptions.length === 0)
      ) {
        handleSelectOption(trimmedQuery);
      } else if (filteredOptions.length > 0) {
        handleSelectOption(filteredOptions[0]);
      }
      return;
    }

    if (e.key === "Escape") {
      if (isOpen) {
        e.preventDefault();
        closeMenu(true);
        inputRef.current?.blur();
      }
      return;
    }

    if (e.key === "Tab" && isOpen) {
      closeMenu(true);
    }
  };

  const renderHighlightedLabel = (option: string) => {
    if (!isFiltering || !trimmedQuery) return option;
    const lowerOpt = option.toLowerCase();
    const lowerQ = trimmedQuery.toLowerCase();
    const matchIdx = lowerOpt.indexOf(lowerQ);
    if (matchIdx === -1) return option;
    const before = option.slice(0, matchIdx);
    const match = option.slice(matchIdx, matchIdx + trimmedQuery.length);
    const after = option.slice(matchIdx + trimmedQuery.length);
    return (
      <>
        {before}
        <span className="font-bold text-primary bg-primary/10 rounded-xs px-0.5">
          {match}
        </span>
        {after}
      </>
    );
  };

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          value={inputText}
          placeholder={value || placeholder}
          onFocus={handleInputFocus}
          onMouseUp={handleInputMouseUp}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          className={cn(
            "w-full h-11 pl-3.5 pr-14 bg-background rounded-xl text-base md:text-sm font-medium text-foreground placeholder:text-muted-foreground/60 outline-none transition-all shadow-2xs truncate cursor-text disabled:cursor-not-allowed disabled:opacity-50",
            error
              ? "border-2 border-rose-500 ring-2 ring-rose-500/20 focus:border-rose-500"
              : isOpen
              ? "border border-zinc-900 dark:border-white ring-1 ring-zinc-900 dark:ring-white"
              : "border border-zinc-400 dark:border-zinc-600 focus:border-zinc-900 dark:focus:border-white focus:ring-1 focus:ring-zinc-900 dark:focus:ring-white",
            inputClassName
          )}
        />

        <div className="absolute right-2 flex items-center gap-0.5">
          {isOpen && inputText.length > 0 && !disabled && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Clear search"
              onMouseDown={handleClearSearch}
              className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
            >
              <CloseLinear strokeWidth={1.75} className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={isOpen ? "Close options" : "Open options"}
            disabled={disabled}
            onMouseDown={handleToggleChevron}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <AltArrowDownLinear
              strokeWidth={1.5}
              className={cn(
                "h-4 w-4 transition-transform duration-150",
                isOpen && "rotate-180 text-foreground"
              )}
            />
          </button>
        </div>
      </div>

      {mounted &&
        isOpen &&
        !disabled &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={{
              position: "fixed",
              left: dropdownRect.left,
              width: dropdownRect.width,
              top: dropdownRect.openUpward ? undefined : dropdownRect.top,
              bottom: dropdownRect.openUpward
                ? window.innerHeight - dropdownRect.top
                : undefined,
              zIndex: 9999,
            }}
            className="rounded-xl border border-border/80 bg-popover text-popover-foreground shadow-xl overflow-hidden animate-in fade-in-0 zoom-in-95 duration-100"
          >
            {/* Subtle Search Status Bar */}
            <div className="px-2.5 py-1.5 bg-muted/40 border-b border-border/60 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 truncate">
                <MagnifierLinear className="h-3 w-3 shrink-0" />
                {isFiltering && trimmedQuery
                  ? `Matches for "${trimmedQuery}"`
                  : "Type to filter or pick from list"}
              </span>
              <span className="font-mono font-semibold text-[10px] shrink-0">
                {filteredOptions.length}/{cleanOptions.length}
              </span>
            </div>

            <div
              ref={listRef}
              style={{ maxHeight: dropdownRect.maxHeight }}
              className="overflow-y-auto p-1.5 space-y-0.5"
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-3 text-center text-xs text-muted-foreground">
                  {emptyText}
                </div>
              ) : (
                filteredOptions.map((option, idx) => {
                  const isSelected =
                    option.toLowerCase() === (value || "").trim().toLowerCase();
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-combo-index={idx}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectOption(option);
                      }}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={cn(
                        "w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer",
                        isHighlighted
                          ? "bg-accent text-accent-foreground"
                          : "hover:bg-accent/70",
                        isSelected && "font-semibold text-primary bg-primary/5"
                      )}
                    >
                      <span className="w-4 h-4 inline-flex items-center justify-center shrink-0">
                        {isSelected && (
                          <CheckLinear
                            strokeWidth={2}
                            className="h-3.5 w-3.5 text-primary"
                          />
                        )}
                      </span>
                      <span className="flex-1 truncate">
                        {renderHighlightedLabel(option)}
                      </span>
                    </button>
                  );
                })
              )}

              {showCustomUseRow && (
                <button
                  type="button"
                  role="option"
                  aria-selected={highlightedIndex === filteredOptions.length}
                  data-combo-index={filteredOptions.length}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectOption(trimmedQuery);
                  }}
                  onMouseEnter={() =>
                    setHighlightedIndex(filteredOptions.length)
                  }
                  className={cn(
                    "w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-primary border-t border-border/60 mt-1 pt-2 transition-colors cursor-pointer",
                    highlightedIndex === filteredOptions.length
                      ? "bg-primary/10"
                      : "hover:bg-primary/10"
                  )}
                >
                  <CheckLinear className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Use &ldquo;{trimmedQuery}&rdquo;
                  </span>
                </button>
              )}

              {showCreateRow && onCreateNew && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const draft = trimmedQuery;
                    closeMenu(true);
                    onCreateNew(draft);
                  }}
                  className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 border-t border-border/60 mt-1 pt-2 transition-colors cursor-pointer"
                >
                  <AddCircleLinear className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {createNewLabel}: &ldquo;{trimmedQuery}&rdquo;
                  </span>
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
