"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import AltArrowLeftLinear from "@icons-d2/react/icons/alt-arrow-left-linear";
import AltArrowRightLinear from "@icons-d2/react/icons/alt-arrow-right-linear";
import CalendarLinear from "@icons-d2/react/icons/calendar-linear";
import CalendarDateLinear from "@icons-d2/react/icons/calendar-date-linear";
import { getTodayStr, getYesterdayStr, getDaysAgoStr, getStartOfMonthStr } from "@/lib/date-utils";

export interface DateFilterRibbonProps {
  dateMode: "single" | "range";
  onDateModeChange: (mode: "single" | "range") => void;
  singleDate: string;
  onSingleDateChange: (date: string) => void;
  startDate: string;
  onStartDateChange: (date: string) => void;
  endDate: string;
  onEndDateChange: (date: string) => void;
  onShiftSingleDate?: (days: number) => void;
  hide30Days?: boolean;
  hideModeToggle?: boolean;
  label?: string;
  className?: string;
}

export function DateFilterRibbon({
  dateMode,
  onDateModeChange,
  singleDate,
  onSingleDateChange,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  onShiftSingleDate,
  hide30Days = false,
  hideModeToggle = false,
  label = "Filter Date",
  className = "",
}: DateFilterRibbonProps) {
  const todayStr = getTodayStr();
  const yesterdayStr = getYesterdayStr();

  const handleRangePreset = (preset: "today" | "7days" | "30days" | "thisMonth" | "all") => {
    if (preset === "today") {
      onStartDateChange(todayStr);
      onEndDateChange(todayStr);
    } else if (preset === "7days") {
      onStartDateChange(getDaysAgoStr(6));
      onEndDateChange(todayStr);
    } else if (preset === "30days") {
      onStartDateChange(getDaysAgoStr(29));
      onEndDateChange(todayStr);
    } else if (preset === "thisMonth") {
      onStartDateChange(getStartOfMonthStr());
      onEndDateChange(todayStr);
    } else if (preset === "all") {
      onStartDateChange("");
      onEndDateChange("");
    }
  };

  const isRange7Days = startDate === getDaysAgoStr(6) && endDate === todayStr;
  const isRange30Days = startDate === getDaysAgoStr(29) && endDate === todayStr;
  const isRangeThisMonth = startDate === getStartOfMonthStr() && endDate === todayStr;
  const isRangeToday = startDate === todayStr && endDate === todayStr;
  const isRangeAll = !startDate && !endDate;

  return (
    <div className={`space-y-1.5 w-full sm:w-auto ${className}`}>
      {/* Top Label & Mode Switcher Pill */}
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <CalendarLinear strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
          <span>{label}</span>
        </label>

        {/* Segmented Pill: Single Date vs Date Range */}
        {!hideModeToggle && (
          <div className="inline-flex items-center p-0.5 rounded-md bg-muted/60 border border-border shrink-0">
            <button
              type="button"
              onClick={() => onDateModeChange("single")}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded-sm transition-colors cursor-pointer flex items-center gap-1 ${
                dateMode === "single"
                  ? "bg-background text-foreground border border-border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Filter by single specific date"
            >
              <span>Single</span>
            </button>
            <button
              type="button"
              onClick={() => onDateModeChange("range")}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded-sm transition-colors cursor-pointer flex items-center gap-1 ${
                dateMode === "range"
                  ? "bg-background text-foreground border border-border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Filter by custom date range (From Date to To Date)"
            >
              <CalendarDateLinear strokeWidth={1.5} aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Range</span>
            </button>
          </div>
        )}
      </div>

      {/* Date Controls Ribbon (Responsive for PC & Mobile) */}
      {dateMode === "single" ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Single Date Picker with Previous / Next Arrows */}
          <div className="flex items-center bg-background border border-border rounded-md p-0.5 shrink-0">
            {onShiftSingleDate && (
              <button
                type="button"
                onClick={() => onShiftSingleDate(-1)}
                className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-sm hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                title="Previous Day"
                aria-label="Previous Day"
              >
                <AltArrowLeftLinear strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
              </button>
            )}

            <input
              type="date"
              value={singleDate}
              onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
              onChange={(e) => onSingleDateChange(e.target.value)}
              className="h-9 px-2 bg-transparent text-xs text-foreground outline-none font-semibold cursor-pointer"
            />

            {onShiftSingleDate && (
              <button
                type="button"
                onClick={() => onShiftSingleDate(1)}
                className="min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-sm hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                title="Next Day"
                aria-label="Next Day"
              >
                <AltArrowRightLinear strokeWidth={1.5} aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Quick Presets for Single Date */}
          <div className="flex items-center gap-1 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onSingleDateChange(todayStr)}
              className={`h-9 px-2.5 text-xs font-semibold cursor-pointer transition-colors rounded-md ${
                singleDate === todayStr
                  ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground bg-background"
              }`}
            >
              Today
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onSingleDateChange(yesterdayStr)}
              className={`h-9 px-2.5 text-xs font-semibold cursor-pointer transition-colors rounded-md ${
                singleDate === yesterdayStr
                  ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground bg-background"
              }`}
            >
              Yesterday
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onSingleDateChange("")}
              className={`h-9 text-xs px-2.5 cursor-pointer font-semibold transition-colors rounded-md ${
                !singleDate
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All Dates
            </Button>
          </div>
        </div>
      ) : (
        /* Date Range Mode: From Date to To Date (Responsive Dual Grid for Mobile & Desktop) */
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-1.5 w-full sm:w-auto">
          {/* Dual Date Input: Side-by-side 50/50 on Mobile with zero overflow */}
          <div className="grid grid-cols-2 sm:flex sm:items-center bg-background border border-border rounded-md p-1 sm:px-2.5 sm:py-0.5 gap-1 sm:gap-1.5 w-full sm:w-auto">
            <div className="flex items-center gap-1.5 px-2 py-1 sm:p-0 rounded-sm bg-muted/20 sm:bg-transparent min-w-0">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider shrink-0">From</span>
              <input
                type="date"
                value={startDate}
                onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                onChange={(e) => onStartDateChange(e.target.value)}
                className="w-full sm:w-auto h-7 sm:h-8 bg-transparent text-xs text-foreground outline-none font-semibold cursor-pointer min-w-0"
              />
            </div>
            <span className="text-muted-foreground/60 hidden sm:inline">→</span>
            <div className="flex items-center gap-1.5 px-2 py-1 sm:p-0 rounded-sm bg-muted/20 sm:bg-transparent min-w-0">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider shrink-0">To</span>
              <input
                type="date"
                value={endDate}
                onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                onChange={(e) => onEndDateChange(e.target.value)}
                className="w-full sm:w-auto h-7 sm:h-8 bg-transparent text-xs text-foreground outline-none font-semibold cursor-pointer min-w-0"
              />
            </div>
          </div>

          {/* Range Quick Presets */}
          <div className="flex items-center gap-1 flex-wrap w-full sm:w-auto overflow-x-auto pb-0.5 sm:pb-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleRangePreset("today")}
              className={`h-9 px-2.5 text-xs font-semibold cursor-pointer transition-colors rounded-md ${
                isRangeToday
                  ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground bg-background"
              }`}
            >
              Today
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleRangePreset("7days")}
              className={`h-9 px-2.5 text-xs font-semibold cursor-pointer transition-colors rounded-md ${
                isRange7Days
                  ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground bg-background"
              }`}
            >
              Last 7D
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleRangePreset("thisMonth")}
              className={`h-9 px-2.5 text-xs font-semibold cursor-pointer transition-colors rounded-md ${
                isRangeThisMonth
                  ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground bg-background"
              }`}
            >
              This Month
            </Button>

            {!hide30Days && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleRangePreset("30days")}
                className={`h-9 px-2.5 text-xs font-semibold cursor-pointer transition-colors rounded-md ${
                  isRange30Days
                    ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground bg-background"
                }`}
              >
                Last 30D
              </Button>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleRangePreset("all")}
              className={`h-9 text-xs px-2.5 cursor-pointer font-semibold transition-colors rounded-md ${
                isRangeAll
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All Dates
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
