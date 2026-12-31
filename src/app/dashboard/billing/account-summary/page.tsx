"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { fetchFromLaravel } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";
import { PageHeader } from "@/components/ui/page-header";
import { AccountSummaryFilters } from "@/components/account-summary/AccountSummaryFilters";
import { AccountSummaryCards } from "@/components/account-summary/AccountSummaryCards";
import { AccountSummaryLedgerTable } from "@/components/account-summary/AccountSummaryLedgerTable";
import {
  type AccountDirectoryItem,
  type AccountLedgerType,
  type AccountSummaryResponse,
  buildAccountSummaryCsv,
  triggerCsvDownload,
} from "@/lib/account-summary-export";
import { getTodayStr, getStartOfMonthStr } from "@/lib/date-utils";

export default function AccountSummaryPage() {
  const toast = useToast();

  const [accounts, setAccounts] = useState<AccountDirectoryItem[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [selectedAccountKey, setSelectedAccountKey] = useState("ALL");
  const [startDate, setStartDate] = useState(() => getStartOfMonthStr());
  const [endDate, setEndDate] = useState(() => getTodayStr());
  const [ledgerType, setLedgerType] = useState<AccountLedgerType>("FULL_LEDGER");
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [summaryData, setSummaryData] = useState<AccountSummaryResponse | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const requestSeqRef = useRef(0);

  const loadAccounts = useCallback(async (fresh = false) => {
    try {
      setLoadingAccounts(true);
      const res = await fetchFromLaravel(
        `/finance/account-summary/accounts${fresh ? "?fresh=1" : ""}`,
        { cacheTtlMs: fresh ? 0 : 30000, skipCache: fresh }
      );
      if (res?.accounts && Array.isArray(res.accounts)) {
        setAccounts(res.accounts);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load RBAC accounts directory.");
    } finally {
      setLoadingAccounts(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAccounts(false);
  }, [loadAccounts]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchText.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchText]);

  const fetchSummary = useCallback(
    async (opts?: {
      targetPage?: number;
      searchOverride?: string;
      accountOverride?: string;
      startOverride?: string;
      endOverride?: string;
      ledgerOverride?: AccountLedgerType;
    }) => {
      const seq = ++requestSeqRef.current;
      const targetPage = opts?.targetPage ?? page;
      const qSearch = opts?.searchOverride ?? debouncedSearch;
      const accKey = opts?.accountOverride ?? selectedAccountKey;
      const sDate = opts?.startOverride ?? startDate;
      const eDate = opts?.endOverride ?? endDate;
      const lType = opts?.ledgerOverride ?? ledgerType;

      try {
        setLoadingSummary(true);
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
        const params = new URLSearchParams({
          account_key: accKey,
          start_date: sDate,
          end_date: eDate,
          ledger_type: lType,
          page: String(targetPage),
          per_page: "50",
          timezone: tz,
        });
        if (qSearch) {
          params.set("search", qSearch);
        }

        const res = await fetchFromLaravel(`/finance/account-summary?${params.toString()}`, {
          skipCache: true,
          timeoutMs: 25000,
        });

        if (seq !== requestSeqRef.current) return;
        if (res && res.status === "success") {
          setSummaryData(res as AccountSummaryResponse);
          setHasSearched(true);
        } else {
          toast.error(res?.message || "Could not generate Account Summary.");
        }
      } catch (err: any) {
        if (seq !== requestSeqRef.current) return;
        toast.error(err?.message || "Error loading Account Summary.");
      } finally {
        if (seq === requestSeqRef.current) {
          setLoadingSummary(false);
        }
      }
    },
    [page, debouncedSearch, selectedAccountKey, startDate, endDate, ledgerType, toast]
  );

  useEffect(() => {
    if (!hasSearched) return;
    setPage(1);
    fetchSummary({ targetPage: 1, searchOverride: debouncedSearch });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePrimarySearch = () => {
    setPage(1);
    fetchSummary({ targetPage: 1 });
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    fetchSummary({ targetPage: nextPage });
  };

  const handleDownloadCsv = async () => {
    if (!summaryData) return;
    try {
      setExporting(true);
      let exportPayload = summaryData;

      if (summaryData.pagination.total > summaryData.rows.length) {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
        const params = new URLSearchParams({
          account_key: selectedAccountKey,
          start_date: startDate,
          end_date: endDate,
          ledger_type: ledgerType,
          export: "1",
          timezone: tz,
        });
        if (debouncedSearch) {
          params.set("search", debouncedSearch);
        }
        const fullRes = await fetchFromLaravel(`/finance/account-summary?${params.toString()}`, {
          skipCache: true,
          timeoutMs: 30000,
        });
        if (fullRes?.status === "success") {
          exportPayload = fullRes as AccountSummaryResponse;
        }
      }

      const safeCode = (exportPayload.selected_account?.code || "ALL").replace(/[^a-zA-Z0-9_-]/g, "_");
      const csvText = buildAccountSummaryCsv(exportPayload);
      triggerCsvDownload(
        csvText,
        `Account_Summary_${safeCode}_${startDate}_to_${endDate}.csv`
      );
      toast.success("Account Summary CSV downloaded.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export CSV.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="w-full max-w-full overflow-x-hidden space-y-5 pb-12 text-foreground">
      <PageHeader
        title="Account Summary"
        subtitle="Select any RBAC account, date range, and ledger status to inspect balances and export styled Excel or CSV reports"
      />

      <AccountSummaryFilters
        accounts={accounts}
        loadingAccounts={loadingAccounts}
        selectedAccountKey={selectedAccountKey}
        onSelectAccountKey={setSelectedAccountKey}
        startDate={startDate}
        onStartDateChange={setStartDate}
        endDate={endDate}
        onEndDateChange={setEndDate}
        ledgerType={ledgerType}
        onLedgerTypeChange={setLedgerType}
        loading={loadingSummary}
        onSearch={handlePrimarySearch}
        onRefreshAccounts={() => loadAccounts(true)}
      />

      {!summaryData && !loadingSummary && (
        <div className="rounded-lg border border-dashed border-border bg-card p-8 sm:p-12 text-center space-y-1.5">
          <p className="text-sm font-medium text-foreground">
            Select an account and date range above, then click Search
          </p>
          <p className="text-xs text-muted-foreground">
            Supports Main Lab, B2B Partners, Collection Centers, Receptionists, and Lab Staff accounts
          </p>
        </div>
      )}

      {summaryData && (
        <div className="space-y-5">
          <AccountSummaryCards
            selectedAccount={summaryData.selected_account}
            periodLabel={summaryData.period.label}
            ledgerType={summaryData.ledger_type}
            summary={summaryData.summary}
          />

          <AccountSummaryLedgerTable
            rows={summaryData.rows}
            summary={summaryData.summary}
            pagination={summaryData.pagination}
            searchText={searchText}
            onSearchTextChange={setSearchText}
            onPageChange={handlePageChange}
            onDownloadCsv={handleDownloadCsv}
            exporting={exporting}
            loading={loadingSummary}
          />
        </div>
      )}
    </div>
  );
}
