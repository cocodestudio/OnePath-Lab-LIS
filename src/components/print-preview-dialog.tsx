"use client";

import React, { useState, useRef, useMemo, useEffect } from "react";
import {
  Dialog, DialogContent, DialogTitle, DialogHeader, DialogDescription, DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import Printer from "@icons-d2/react/icons/printer-linear";
import FileText from "@icons-d2/react/icons/file-text-linear";
import CheckCircle2 from "@icons-d2/react/icons/check-circle-linear";
import ChevronUp from "@icons-d2/react/icons/alt-arrow-up-linear";
import ChevronDown from "@icons-d2/react/icons/alt-arrow-down-linear";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";
import Eye from "@icons-d2/react/icons/eye-linear";
import EyeOff from "@icons-d2/react/icons/eye-closed-linear";
import Save from "@icons-d2/react/vadivam/icons/save";
import Check from "@icons-d2/react/icons/check-linear";
import Loader2 from "@icons-d2/react/vadivam/icons/loader-circle";
import Sparkles from "@icons-d2/react/icons/stars-linear";
import Sliders from "@icons-d2/react/icons/tuning-2-linear";
import BookOpen from "@icons-d2/react/icons/book-linear";
import GripVertical from "@icons-d2/react/icons/grip-vertical-linear";
import Layers from "@icons-d2/react/icons/layers-linear";
import ChevronRight from "@icons-d2/react/icons/alt-arrow-right-linear";
import Phone from "@icons-d2/react/icons/phone-linear";
import Send from "@icons-d2/react/icons/send-square-linear";
import Download from "@icons-d2/react/icons/download-linear";
import MoreVertical from "@icons-d2/react/icons/menu-dots-vertical-linear";
import ExternalLink from "@icons-d2/react/vadivam/icons/external-link";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { useReactToPrint } from "react-to-print";
import { ReportSheet, PaginatedReportPreview, type PrintSettings, type ReportTest } from "@/components/report-sheet";
import { WhatsAppQrDialog } from "@/components/whatsapp-qr-dialog";
import { AiReportGenerationModal } from "@/components/ai-report-generation-modal";
import { resolvePatientPhone } from "@/components/fullscreen-print-report-modal";
import { fetchFromLaravel, getCleanLetterheadUrl, clearApiCache } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";
import {
  downloadNativePdf,
  openNativePdfInNewTab,
  getNativePdfBase64,
  computeReportPdfOptionsHash,
} from "@/lib/pdf-report-downloader";

interface PrintPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  report: any;
  onLayoutSaved?: () => void | Promise<void>;
  hideWhatsApp?: boolean;
  hideSmartReport?: boolean;
}

interface TopLevelBlock {
  id: string;
  name: string;
  isGroup: boolean;
  unit?: string;
  items: ReportTest[];
}

const A4_W = 794;

/**
 * High-Fidelity A4 Report Preview Shimmer Skeleton
 * Replaces generic spinners with an authentic A4 report skeleton
 * featuring simulated letterhead, patient demographics, and parameter rows.
 */
function ReportPreviewShimmer({ scale = 0.8 }: { scale?: number }) {
  const width = Math.round(A4_W * scale);
  const height = Math.round(1123 * scale);

  return (
    <div
      style={{
        width: `${width}px`,
        height: `${height}px`,
        maxWidth: "100%",
      }}
      className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-lg p-5 sm:p-8 flex flex-col justify-between overflow-hidden relative select-none shimmer-card-pulse"
    >
      {/* Top Header Shimmer */}
      <div className="space-y-4">
        <div className="flex items-start justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="h-10 sm:h-12 w-10 sm:w-12 rounded-lg bg-zinc-200 dark:bg-zinc-800 shrink-0 animate-pulse" />
            <div className="space-y-1.5">
              <div className="h-3.5 sm:h-4 w-32 sm:w-48 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
              <div className="h-2 sm:h-2.5 w-44 sm:w-64 rounded bg-zinc-100 dark:bg-zinc-850 animate-pulse" />
            </div>
          </div>
          <div className="space-y-1.5 text-right">
            <div className="h-2.5 sm:h-3 w-20 sm:w-28 rounded bg-zinc-200 dark:bg-zinc-800 ml-auto animate-pulse" />
            <div className="h-2 sm:h-2.5 w-24 sm:w-36 rounded bg-zinc-100 dark:bg-zinc-850 ml-auto animate-pulse" />
          </div>
        </div>

        {/* Patient Demographics Card */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-zinc-800/60">
          <div className="space-y-1">
            <div className="h-1.5 sm:h-2 w-12 sm:w-14 rounded bg-zinc-200 dark:bg-zinc-700 animate-pulse" />
            <div className="h-2.5 sm:h-3 w-20 sm:w-28 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
          </div>
          <div className="space-y-1">
            <div className="h-1.5 sm:h-2 w-10 sm:w-12 rounded bg-zinc-200 dark:bg-zinc-700 animate-pulse" />
            <div className="h-2.5 sm:h-3 w-16 sm:w-20 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
          </div>
          <div className="space-y-1">
            <div className="h-1.5 sm:h-2 w-12 sm:w-16 rounded bg-zinc-200 dark:bg-zinc-700 animate-pulse" />
            <div className="h-2.5 sm:h-3 w-20 sm:w-24 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
          </div>
          <div className="space-y-1">
            <div className="h-1.5 sm:h-2 w-14 sm:w-16 rounded bg-zinc-200 dark:bg-zinc-700 animate-pulse" />
            <div className="h-2.5 sm:h-3 w-16 sm:w-20 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
          </div>
        </div>

        {/* Diagnostic Department Header */}
        <div className="pt-1.5 flex items-center justify-between">
          <div className="h-3 sm:h-3.5 w-28 sm:w-36 rounded bg-zinc-300 dark:bg-zinc-700 animate-pulse" />
          <div className="h-2 sm:h-2.5 w-16 sm:w-20 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
        </div>

        {/* Table Header Row */}
        <div className="h-6 sm:h-7 w-full rounded bg-zinc-100 dark:bg-zinc-850 grid grid-cols-12 gap-2 px-3 items-center border border-zinc-200/50 dark:border-zinc-800/50">
          <div className="col-span-5 h-2 sm:h-2.5 rounded bg-zinc-300 dark:bg-zinc-700 animate-pulse" />
          <div className="col-span-2 h-2 sm:h-2.5 rounded bg-zinc-300 dark:bg-zinc-700 animate-pulse" />
          <div className="col-span-2 h-2 sm:h-2.5 rounded bg-zinc-300 dark:bg-zinc-700 animate-pulse" />
          <div className="col-span-3 h-2 sm:h-2.5 rounded bg-zinc-300 dark:bg-zinc-700 animate-pulse" />
        </div>

        {/* Table Parameter Rows */}
        <div className="space-y-2 pt-0.5">
          {[1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="grid grid-cols-12 gap-2 px-3 py-1 items-center border-b border-zinc-100 dark:border-zinc-850/60">
              <div
                className="col-span-5 h-2 sm:h-2.5 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse"
                style={{ width: `${55 + (i % 4) * 12}%` }}
              />
              <div className="col-span-2 h-2 sm:h-2.5 w-10 sm:w-14 rounded bg-zinc-300/80 dark:bg-zinc-700/80 animate-pulse" />
              <div className="col-span-2 h-1.5 sm:h-2 w-8 sm:w-10 rounded bg-zinc-200/60 dark:bg-zinc-800/60 animate-pulse" />
              <div className="col-span-3 h-1.5 sm:h-2 w-14 sm:w-20 rounded bg-zinc-200/60 dark:bg-zinc-800/60 animate-pulse" />
            </div>
          ))}
        </div>
      </div>

      {/* Footer Area */}
      <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-end justify-between">
        <div className="flex items-center gap-2">
          <div className="h-10 sm:h-12 w-10 sm:w-12 rounded bg-zinc-200 dark:bg-zinc-800 shrink-0 animate-pulse" />
          <div className="space-y-1">
            <div className="h-1.5 sm:h-2 w-16 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
            <div className="h-1.5 sm:h-2 w-20 rounded bg-zinc-100 dark:bg-zinc-850 animate-pulse" />
          </div>
        </div>
        <div className="space-y-1.5 text-right">
          <div className="h-6 sm:h-7 w-20 sm:w-24 rounded bg-zinc-200/80 dark:bg-zinc-800/80 ml-auto animate-pulse" />
          <div className="h-2 sm:h-2.5 w-24 sm:w-28 rounded bg-zinc-300 dark:bg-zinc-700 ml-auto animate-pulse" />
          <div className="h-1.5 sm:h-2 w-16 sm:w-20 rounded bg-zinc-200/70 dark:bg-zinc-850 ml-auto animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export function PrintPreviewDialog({
  open,
  onOpenChange,
  report,
  onLayoutSaved,
  hideWhatsApp = false,
  hideSmartReport = false,
}: PrintPreviewDialogProps) {
  const router = useRouter();
  const toast = useToast();

  const isSampleTest = Boolean(report?.id && String(report.id).startsWith("sample-"));
  const canShowWhatsApp = !hideWhatsApp && !isSampleTest;
  const canShowSmartReport = !hideSmartReport && !isSampleTest;
  const [useCustomLetterpad, setUseCustomLetterpad] = useState(false);
  const [showInterpretation, setShowInterpretation] = useState(true);
  const [separatePagePerTest, setSeparatePagePerTest] = useState<boolean>(() => {
    const rs = report?.lab?.report_settings || report?.lab?.reportSettings;
    return Boolean(rs?.separatePagePerTest);
  });
  const [excludedMainTests, setExcludedMainTests] = useState<string[]>([]);
  const [previewScale, setPreviewScale] = useState(0.8);
  const [isGeneratingAiReport, setIsGeneratingAiReport] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  const [mobileTab, setMobileTab] = useState<"preview" | "controls">("preview");

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setPreviewScale(0.42);
    }
  }, []);

  useEffect(() => {
    if (report?.lab) {
      const rs = report.lab.report_settings || report.lab.reportSettings;
      if (rs && typeof rs.separatePagePerTest === "boolean") {
        setSeparatePagePerTest(rs.separatePagePerTest);
      }
    }
  }, [report]);

  // Top-level Parameter Blocks state (supports standalone parameters & full group blocks like DLC)
  const [blocksList, setBlocksList] = useState<TopLevelBlock[]>([]);
  const [hiddenBlockIds, setHiddenBlockIds] = useState<string[]>([]);
  const [draggedBlockIdx, setDraggedBlockIdx] = useState<number | null>(null);
  const [expandedGroupIds, setExpandedGroupIds] = useState<string[]>([]);

  const [isSavingLayout, setIsSavingLayout] = useState(false);
  const [layoutSavedSuccess, setLayoutSavedSuccess] = useState(false);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isPhonePromptOpen, setIsPhonePromptOpen] = useState(false);
  const [customPhone, setCustomPhone] = useState("");
  const [savePhoneToProfile, setSavePhoneToProfile] = useState(true);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isPreviewReady, setIsPreviewReady] = useState(false);

  // Preview Shimmer Effect: Displays realistic A4 skeleton while report layout settles
  useEffect(() => {
    if (open) {
      setIsPreviewReady(false);
      const timer = setTimeout(() => {
        setIsPreviewReady(true);
      }, 550);
      return () => clearTimeout(timer);
    } else {
      setIsPreviewReady(false);
    }
  }, [open, useCustomLetterpad, showInterpretation, separatePagePerTest, excludedMainTests]);

  const containerRef = useRef<HTMLDivElement>(null);
  const scrollListRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const whatsappPrintRef = useRef<HTMLDivElement>(null);

  /* ── Build Top-Level Blocks from results ─────────────────── */
  const buildBlocksFromResults = (results: ReportTest[]): TopLevelBlock[] => {
    if (!Array.isArray(results) || results.length === 0) return [];

    const blocks: TopLevelBlock[] = [];
    const groupMap = new Map<string, TopLevelBlock>();

    results.forEach((item) => {
      // Check if item belongs to a subgroup (e.g. Differential Leukocyte Count)
      if (item.test.parent?.parent) {
        const groupName = item.test.parent.name;
        const groupId = `group-${item.test.parent.id || groupName}`;

        if (!groupMap.has(groupName)) {
          const newGroup: TopLevelBlock = {
            id: groupId,
            name: groupName,
            isGroup: true,
            items: [item],
          };
          groupMap.set(groupName, newGroup);
          blocks.push(newGroup);
        } else {
          groupMap.get(groupName)!.items.push(item);
        }
      } else {
        // Standalone parameter
        blocks.push({
          id: item.id || `res-${item.test.id || item.test.name}`,
          name: item.test.name,
          unit: item.test.unit,
          isGroup: false,
          items: [item],
        });
      }
    });

    // Sort items within each group
    blocks.forEach((b) => {
      if (b.isGroup) {
        b.items.sort((a, b) => {
          const orderA = a.test.sort_order ?? (a.test as any)?.sortOrder ?? 0;
          const orderB = b.test.sort_order ?? (b.test as any)?.sortOrder ?? 0;
          if (orderA !== orderB && orderA !== 0 && orderB !== 0) return orderA - orderB;
          return 0;
        });
      }
    });

    // Sort blocks by sort_order
    blocks.sort((a, b) => {
      const getBlockOrder = (block: TopLevelBlock) => {
        if (block.isGroup) {
          const pOrder = block.items[0]?.test?.parent?.sort_order ?? (block.items[0]?.test?.parent as any)?.sortOrder ?? 0;
          const minItemOrder = block.items[0]?.test?.sort_order ?? (block.items[0]?.test as any)?.sortOrder ?? 0;
          return minItemOrder || pOrder;
        }
        return block.items[0]?.test?.sort_order ?? (block.items[0]?.test as any)?.sortOrder ?? 0;
      };

      const orderA = getBlockOrder(a);
      const orderB = getBlockOrder(b);
      if (orderA !== orderB && orderA !== 0 && orderB !== 0) return orderA - orderB;
      if (orderA !== 0 && orderB === 0) return -1;
      if (orderA === 0 && orderB !== 0) return 1;
      return 0;
    });

    return blocks;
  };

  /* ── Helper to extract initial hidden parameter & group IDs from results ── */
  const getInitialHiddenIdsFromResults = (results: ReportTest[], blocks: TopLevelBlock[]): string[] => {
    const hidden = new Set<string>();

    blocks.forEach((block) => {
      if (block.isGroup) {
        const parentTest = block.items[0]?.test?.parent;
        const isParentHidden = Boolean(parentTest?.isHidden ?? parentTest?.is_hidden);
        const allSubsHidden = block.items.length > 0 && block.items.every(it => Boolean(it.test?.isHidden ?? it.test?.is_hidden));

        if (isParentHidden || allSubsHidden) {
          hidden.add(block.id);
          if (parentTest?.id) hidden.add(String(parentTest.id));
        }

        block.items.forEach(it => {
          if (Boolean(it.test?.isHidden ?? it.test?.is_hidden)) {
            if (it.test?.id) hidden.add(String(it.test.id));
            if (it.id) hidden.add(String(it.id));
          }
        });
      } else {
        const it = block.items[0];
        const isHidden = Boolean(it?.test?.isHidden ?? it?.test?.is_hidden);
        if (isHidden) {
          hidden.add(block.id);
          if (it?.test?.id) hidden.add(String(it.test.id));
          if (it?.id) hidden.add(String(it.id));
        }
      }
    });

    return Array.from(hidden);
  };

  /* ── reset & sync on open ─────────────────────────────────── */
  const prevOpenRef = useRef(false);
  const prevReportIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open || !report) {
      prevOpenRef.current = open;
      return;
    }

    const currentReportId = String(report.id || report.testId || (report as any).mainTestId || "");
    const isFreshOpen = !prevOpenRef.current && open;
    const isDifferentReport = prevReportIdRef.current !== currentReportId;

    prevOpenRef.current = open;
    prevReportIdRef.current = currentReportId;

    if (isFreshOpen || isDifferentReport) {
      const rs = report.lab?.report_settings || report.lab?.reportSettings;
      setUseCustomLetterpad(false);
      setShowInterpretation(true);
      setSeparatePagePerTest(Boolean(rs?.separatePagePerTest));
      setExcludedMainTests([]);
      setLayoutSavedSuccess(false);

      if (Array.isArray(report.results)) {
        const initialBlocks = buildBlocksFromResults(report.results);
        setBlocksList(initialBlocks);
        const initialHidden = getInitialHiddenIdsFromResults(report.results, initialBlocks);
        setHiddenBlockIds(initialHidden);
      }
    }
  }, [open, report]);

  /* ── Check if block or item is effectively hidden ───────────── */
  const isBlockEffectivelyHidden = (block: TopLevelBlock): boolean => {
    if (hiddenBlockIds.includes(block.id)) return true;
    if (block.isGroup) {
      const parentId = block.items[0]?.test?.parent?.id;
      if (parentId && hiddenBlockIds.includes(String(parentId))) return true;
      return block.items.length > 0 && block.items.every(it => {
        const itId = it.test?.id ? String(it.test.id) : it.id;
        return hiddenBlockIds.includes(itId) || hiddenBlockIds.includes(it.id);
      });
    } else {
      const it = block.items[0];
      const itId = it?.test?.id ? String(it.test.id) : it?.id;
      return Boolean(itId && (hiddenBlockIds.includes(itId) || hiddenBlockIds.includes(it?.id || "")));
    }
  };

  const isItemEffectivelyHidden = (block: TopLevelBlock, item: ReportTest): boolean => {
    if (isBlockEffectivelyHidden(block)) return true;
    const itId = item.test?.id ? String(item.test.id) : item.id;
    return hiddenBlockIds.includes(itId) || hiddenBlockIds.includes(item.id);
  };

  /* ── scale to fit preview pane width ───────────────── */
  useEffect(() => {
    if (!open) return;
    const update = () => {
      if (!containerRef.current) return;
      const cw = containerRef.current.clientWidth;
      if (cw > 0) {
        const availW = Math.max(300, cw - (window.innerWidth < 640 ? 20 : 64));
        setPreviewScale(Math.min(1, Math.max(0.35, availW / A4_W)));
      }
    };

    update();
    const t1 = setTimeout(update, 50);
    const t2 = setTimeout(update, 200);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && containerRef.current) {
      ro = new ResizeObserver(update);
      ro.observe(containerRef.current);
    }

    window.addEventListener("resize", update);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      if (ro) ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [open]);

  /* ── Drag & Drop Handlers with Auto-scroll ──────────── */
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedBlockIdx(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";

    // Auto-scroll logic while dragging near list edges
    if (scrollListRef.current) {
      const rect = scrollListRef.current.getBoundingClientRect();
      const offsetTop = e.clientY - rect.top;
      const offsetBottom = rect.bottom - e.clientY;

      if (offsetTop < 40) {
        scrollListRef.current.scrollTop -= 8;
      } else if (offsetBottom < 40) {
        scrollListRef.current.scrollTop += 8;
      }
    }
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedBlockIdx === null || draggedBlockIdx === targetIndex) return;

    setBlocksList(prev => {
      const next = [...prev];
      const [moved] = next.splice(draggedBlockIdx, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setDraggedBlockIdx(null);
  };

  const moveBlock = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= blocksList.length) return;

    setBlocksList(prev => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
  };

  const toggleBlockVisibility = (blockId: string) => {
    const block = blocksList.find(b => b.id === blockId);
    const currentlyHidden = block ? isBlockEffectivelyHidden(block) : hiddenBlockIds.includes(blockId);

    setHiddenBlockIds(prev => {
      const set = new Set(prev);
      if (currentlyHidden) {
        set.delete(blockId);
        if (block) {
          const parentId = block.items[0]?.test?.parent?.id;
          if (parentId) set.delete(String(parentId));
          if (block.isGroup) {
            block.items.forEach(it => {
              if (it.test?.id) set.delete(String(it.test.id));
              if (it.id) set.delete(String(it.id));
            });
          } else {
            const it = block.items[0];
            if (it?.test?.id) set.delete(String(it.test.id));
            if (it?.id) set.delete(String(it.id));
          }
        }
      } else {
        set.add(blockId);
        if (block) {
          const parentId = block.items[0]?.test?.parent?.id;
          if (parentId) set.add(String(parentId));
          if (block.isGroup) {
            block.items.forEach(it => {
              if (it.test?.id) set.add(String(it.test.id));
              if (it.id) set.add(String(it.id));
            });
          } else {
            const it = block.items[0];
            if (it?.test?.id) set.add(String(it.test.id));
            if (it?.id) set.add(String(it.id));
          }
        }
      }
      return Array.from(set);
    });
  };

  const toggleSubItemVisibility = (blockId: string, itemId: string) => {
    setHiddenBlockIds(prev => {
      const set = new Set(prev);
      if (set.has(itemId)) {
        set.delete(itemId);
        set.delete(blockId);
      } else {
        set.add(itemId);
        const block = blocksList.find(b => b.id === blockId);
        if (block && block.items.length > 0) {
          const allHidden = block.items.every(it => {
            const itId = it.test?.id ? String(it.test.id) : it.id;
            return itId === itemId || set.has(itId) || set.has(it.id);
          });
          if (allHidden) {
            set.add(blockId);
          }
        }
      }
      return Array.from(set);
    });
  };

  const toggleGroupExpand = (groupId: string) => {
    setExpandedGroupIds(prev =>
      prev.includes(groupId) ? prev.filter(id => id !== groupId) : [...prev, groupId]
    );
  };

  /* ── Save Layout to Database ────────────────────────── */
  const handleSaveLayout = async () => {
    if (!report?.results || blocksList.length === 0) return;
    setIsSavingLayout(true);
    setLayoutSavedSuccess(false);

    try {
      const firstRes = report.results[0];
      const rawTestId = report?.testId || report?.mainTestId || firstRes?.test?.parent?.parent?.id || firstRes?.test?.parent?.id || firstRes?.test?.id || report?.id;
      const cleanTestId = String(rawTestId || "").replace(/^sample-/, '');

      // Group parameters by their parent root test
      const testParamMap = new Map<string, any[]>();

      blocksList.forEach((block, blockIdx) => {
        const isBlockHidden = isBlockEffectivelyHidden(block);
        const blockOrder = (blockIdx + 1) * 100;

        const firstItem = block.items[0];
        const rootId = firstItem?.test?.parent?.parent?.id 
          || firstItem?.test?.parent?.id 
          || firstItem?.test?.id 
          || cleanTestId;

        if (!testParamMap.has(rootId)) {
          testParamMap.set(rootId, []);
        }
        const targetList = testParamMap.get(rootId)!;

        if (block.isGroup) {
          // If group is hidden, mark all its items hidden
          const parentSubTestId = block.items[0]?.test?.parent?.id;
          targetList.push({
            id: parentSubTestId,
            name: block.name,
            test_code: (block.items[0]?.test?.parent as any)?.testCode || (block.items[0]?.test?.parent as any)?.test_code,
            sort_order: blockOrder,
            is_hidden: isBlockHidden,
          });

          block.items.forEach((item, itemIdx) => {
            const isItemHidden = isItemEffectivelyHidden(block, item);
            targetList.push({
              id: item.test?.id,
              name: item.test?.name,
              test_code: item.test?.testCode || (item.test as any)?.test_code,
              sort_order: blockOrder + itemIdx + 1,
              is_hidden: isItemHidden,
            });
          });
        } else {
          const item = block.items[0];
          if (item?.test) {
            const isItemHidden = isItemEffectivelyHidden(block, item);
            targetList.push({
              id: item.test.id,
              name: item.test.name || block.name,
              test_code: item.test.testCode || (item.test as any)?.test_code,
              sort_order: blockOrder + 1,
              is_hidden: isItemHidden,
            });
          }
        }
      });

      // Send layout save requests for all affected tests
      for (const [tId, pPayload] of Array.from(testParamMap.entries())) {
        const cleanId = String(tId || cleanTestId || "").replace(/^sample-/, '');
        if (cleanId && cleanId !== "preview-temp-id" && cleanId !== "undefined") {
          await fetchFromLaravel(`/tests/${cleanId}/report-layout`, {
            method: "POST",
            body: JSON.stringify({
              parameters: pPayload,
              show_interpretation: showInterpretation,
            }),
          });
        }
      }

      // Invalidate API caches immediately so all pages reflect new parameter order
      clearApiCache("/tests");
      clearApiCache("/reports");

      // Notify parent to revalidate tests
      if (onLayoutSaved) {
        try {
          await onLayoutSaved();
        } catch (cbErr) {
          console.warn("onLayoutSaved callback notice:", cbErr);
        }
      }

      // Turn off loading state FIRST before showing success
      setIsSavingLayout(false);
      setLayoutSavedSuccess(true);
      toast.success("Layout Saved", "Parameter sequence & report preferences saved permanently for this lab!");
      setTimeout(() => setLayoutSavedSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to save layout:", err);
      setIsSavingLayout(false);
      toast.error("Save Failed", err.message || "Could not save custom layout.");
    }
  };

  /* ── Derived active filtered report ──────────────────── */
  const activeReport = useMemo(() => {
    if (!report) return null;

    // Use blocksList if initialized, or fallback to buildBlocksFromResults immediately on Frame 0
    const effectiveBlocks = blocksList.length > 0 ? blocksList : buildBlocksFromResults(report.results || []);

    // Flatten blocksList into results array in exact sequential order with updated sort_order
    const orderedResults: ReportTest[] = [];
    effectiveBlocks.forEach((block, blockIdx) => {
      if (isBlockEffectivelyHidden(block)) return;
      const blockOrder = (blockIdx + 1) * 100;
      block.items.forEach((item, itemIdx) => {
        if (isItemEffectivelyHidden(block, item)) return;

        let n = item.test.name;
        if (item.test.parent?.parent) n = item.test.parent.parent.name;
        else if (item.test.parent) n = item.test.parent.name;

        if (!excludedMainTests.includes(n)) {
          const itemSeq = blockOrder + itemIdx + 1;
          orderedResults.push({
            ...item,
            test: {
              ...item.test,
              sort_order: itemSeq,
              sortOrder: itemSeq,
              ...(item.test.parent ? {
                parent: {
                  ...item.test.parent,
                  sort_order: blockOrder,
                  sortOrder: blockOrder,
                }
              } : {})
            }
          });
        }
      });
    });

    const labObj = report.lab || {};
    const rawLabSettings = labObj.reportSettings ?? labObj.report_settings;
    let rs: any = {};
    if (typeof rawLabSettings === 'string') {
      try {
        rs = JSON.parse(rawLabSettings || '{}');
      } catch {
        rs = {};
      }
    } else if (rawLabSettings && typeof rawLabSettings === 'object') {
      rs = { ...rawLabSettings };
    }

    if (!rs.doctorSignatures && !rs.doctor_signatures && !rs.doctorSignature && !rs.doctor_signature) {
      try {
        if (typeof window !== "undefined") {
          const cached = localStorage.getItem("lis_cached_report_settings");
          if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed && typeof parsed === "object") {
              rs = { ...parsed, ...rs };
            }
          }
        }
      } catch { }
    }

    return {
      ...report,
      lab: {
        ...labObj,
        report_settings: {
          ...rs,
          separatePagePerTest,
        },
        reportSettings: {
          ...rs,
          separatePagePerTest,
        },
      },
      results: orderedResults,
    };
  }, [report, blocksList, hiddenBlockIds, excludedMainTests, separatePagePerTest]);

  const availableMainTests = useMemo(() => {
    if (!report?.results) return [];
    const names = new Set<string>();
    report.results.forEach((item: any) => {
      let n = item.test.name;
      if (item.test.parent?.parent) n = item.test.parent.parent.name;
      else if (item.test.parent) n = item.test.parent.name;
      names.add(n);
    });
    return Array.from(names);
  }, [report]);

  const printSettings: PrintSettings | undefined = useMemo(() => {
    if (!report) return undefined;
    const lab = (report.lab || {}) as any;
    const rawBg =
      lab.printBgImage ||
      lab.print_bg_image ||
      report?.lab?.printBgImage ||
      report?.lab?.print_bg_image ||
      (typeof window !== "undefined" ? localStorage.getItem("lis_cached_letterhead") : null) ||
      (() => {
        if (typeof window !== "undefined") {
          try {
            const cached = localStorage.getItem("lis_cached_lab");
            if (cached) {
              const parsed = JSON.parse(cached);
              return parsed?.printBgImage || parsed?.print_bg_image || null;
            }
          } catch {}
        }
        return null;
      })() ||
      null;
    const hasBg = Boolean(rawBg && rawBg !== "null" && rawBg !== "undefined" && rawBg !== "none");
    // Only letterhead image toggles — margins & heights ALWAYS from saved settings
    const bgImage = useCustomLetterpad && hasBg ? getCleanLetterheadUrl(rawBg) : null;

    return {
      bgImage,
      headerHeight: lab.printHeaderHeight ?? lab.print_header_height ?? 185,
      footerHeight: lab.printFooterHeight ?? lab.print_footer_height ?? 95,
      marginLeft: lab.printMarginLeft ?? lab.print_margin_left ?? 32,
      marginRight: lab.printMarginRight ?? lab.print_margin_right ?? 32,
    };
  }, [report, useCustomLetterpad]);

  // ── Dedicated WhatsApp Settings (ALWAYS with full letterhead, header & footer) ──
  const whatsappPrintSettings: PrintSettings | undefined = useMemo(() => {
    if (!report) return undefined;
    const lab = (report.lab || {}) as any;
    const rawBg =
      lab.printBgImage ||
      lab.print_bg_image ||
      report?.lab?.printBgImage ||
      report?.lab?.print_bg_image ||
      (typeof window !== "undefined" ? localStorage.getItem("lis_cached_letterhead") : null) ||
      (() => {
        if (typeof window !== "undefined") {
          try {
            const cached = localStorage.getItem("lis_cached_lab");
            if (cached) {
              const parsed = JSON.parse(cached);
              return parsed?.printBgImage || parsed?.print_bg_image || null;
            }
          } catch {}
        }
        return null;
      })() ||
      null;
    const hasBg = Boolean(rawBg && rawBg !== "null" && rawBg !== "undefined" && rawBg !== "none");
    const bgImage = hasBg ? getCleanLetterheadUrl(rawBg) : null;

    return {
      bgImage,
      headerHeight: lab.printHeaderHeight ?? lab.print_header_height ?? 185,
      footerHeight: lab.printFooterHeight ?? lab.print_footer_height ?? 95,
      marginLeft: lab.printMarginLeft ?? lab.print_margin_left ?? 32,
      marginRight: lab.printMarginRight ?? lab.print_margin_right ?? 32,
    };
  }, [report]);

  const [cachedCdnPdf, setCachedCdnPdf] = useState<{ url: string; hash: string } | null>(null);

  useEffect(() => {
    const existingUrl = report?.pdfUrl || report?.pdf_url || null;
    const existingHash = report?.pdfHash || report?.pdf_hash || "";
    if (existingUrl) {
      setCachedCdnPdf({ url: existingUrl, hash: existingHash });
    } else {
      setCachedCdnPdf(null);
    }
  }, [report?.id, report?.pdfUrl, report?.pdf_url, report?.pdfHash, report?.pdf_hash]);

  const pdfOptionsHash = useMemo(() => {
    return computeReportPdfOptionsHash({
      reportId: report?.id,
      updatedAt: report?.updatedAt || report?.updated_at || "",
      status: activeReport?.status || report?.status,
      printWithHeaderFooter: Boolean(printSettings?.bgImage),
      separatePagePerTest: false,
      hideInterpretation: !showInterpretation,
    });
  }, [report?.id, report?.updatedAt, report?.updated_at, activeReport?.status, report?.status, printSettings?.bgImage, showInterpretation]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: report ? `Report_${report.customId}` : "Report",
  });

  // ── Open Native Vector PDF in New Tab (Labsmart / CloudFront Instant Viewer) ──────
  const handleOpenPdfInNewTab = async () => {
    if (!printRef.current || !activeReport) {
      toast.error("Not Ready", "Report preview is still rendering. Please wait a moment.");
      return;
    }

    setIsDownloadingPdf(true);
    try {
      const pName = (report?.patient?.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
      const rCode = (report?.customId || report?.id || "Report").replace(/[^a-zA-Z0-9_-]/g, "_");
      const filename = `LabReport_${rCode}_${pName}.pdf`;

      await openNativePdfInNewTab({
        printContainer: printRef.current,
        filename,
        reportId: report?.id,
        optionsHash: pdfOptionsHash,
        cachedPdfUrl: cachedCdnPdf?.url,
        cachedPdfHash: cachedCdnPdf?.hash,
        onPdfCached: (url, hash) => setCachedCdnPdf({ url, hash }),
      });
    } catch (err: any) {
      console.error("Open PDF tab error:", err);
      toast.error("PDF Error", err?.message || "Failed to open report PDF in new tab.");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // ── Direct Pixel-Perfect High-Resolution Native Vector PDF Download (CloudFront S3 Cached) ──────
  const handleDirectDownloadPdf = async () => {
    if (!printRef.current || !activeReport) {
      toast.error("Not Ready", "Report preview is still rendering. Please wait a moment.");
      return;
    }

    setIsDownloadingPdf(true);
    const hasCdnHit = Boolean(cachedCdnPdf?.url && cachedCdnPdf.hash === pdfOptionsHash);
    const toastId = hasCdnHit ? null : toast.loading("Generating PDF...", "Rendering crisp high-resolution vector PDF...");

    try {
      const pName = (report?.patient?.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
      const rCode = (report?.customId || report?.id || "Report").replace(/[^a-zA-Z0-9_-]/g, "_");
      const filename = `LabReport_${rCode}_${pName}.pdf`;

      await downloadNativePdf({
        printContainer: printRef.current,
        filename,
        reportId: report?.id,
        optionsHash: pdfOptionsHash,
        cachedPdfUrl: cachedCdnPdf?.url,
        cachedPdfHash: cachedCdnPdf?.hash,
        onPdfCached: (url, hash) => setCachedCdnPdf({ url, hash }),
      });

      if (toastId) toast.dismiss(toastId);
      toast.success("Downloaded", `${filename} downloaded successfully!`);
    } catch (err: any) {
      if (toastId) toast.dismiss(toastId);
      console.error("Direct PDF download error:", err);
      toast.error("Download Error", err?.message || "Failed to generate report PDF.");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleWhatsApp = () => {
    const rawPhone = resolvePatientPhone(activeReport || report);
    const digitsOnly = rawPhone.replace(/\D/g, "");
    if (!digitsOnly || digitsOnly.length < 10) {
      toast.error("Phone Number Missing", "Patient has no 10-digit mobile number registered. Please update patient details with mobile number.");
      return;
    }
    const tenDigits = digitsOnly.slice(-10);

    setIsSendingWhatsApp(true);
    const toastId = toast.loading("Sending WhatsApp...", `Dispatching report to patient (+91 ${tenDigits}) in background...`);

    // Background Async PDF Generation & Delivery (Never blocks the user)
    (async () => {
      try {
        let targetRef = whatsappPrintRef.current;
        if (!targetRef) {
          await new Promise((r) => setTimeout(r, 120));
          targetRef = whatsappPrintRef.current;
        }
        if (!targetRef) {
          await new Promise((r) => setTimeout(r, 150));
          targetRef = whatsappPrintRef.current;
        }
        if (!targetRef) {
          targetRef = printRef.current;
        }

        if (!targetRef || !activeReport) {
          toast.dismiss(toastId);
          setIsSendingWhatsApp(false);
          return;
        }

        const pName = (report?.patient?.name || "Patient").replace(/[^a-zA-Z0-9_-]/g, "_");
        const rCode = (report?.customId || report?.id || "Report").replace(/[^a-zA-Z0-9_-]/g, "_");
        const filename = `LabReport_${rCode}_${pName}.pdf`;

        const pdfBase64 = await getNativePdfBase64({
          printContainer: targetRef,
          filename,
          reportId: report?.id,
          optionsHash: pdfOptionsHash,
          cachedPdfUrl: cachedCdnPdf?.url,
          cachedPdfHash: cachedCdnPdf?.hash,
          onPdfCached: (url, hash) => setCachedCdnPdf({ url, hash }),
        });

        const res = await fetchFromLaravel(`/reports/${report.id}/send-whatsapp`, {
          method: "POST",
          body: JSON.stringify({
            pdf_base64: pdfBase64,
            phone: tenDigits,
            save_phone: false,
            async: false,
          }),
        });

        toast.dismiss(toastId);
        if (res && (res.status === "error" || res.error)) {
          toast.error("Dispatch Failed", res?.message || "Could not deliver WhatsApp message via Meta Cloud API.");
        } else {
          toast.success("Sent on WhatsApp!", res?.message || `Report delivered to patient's WhatsApp (+91 ${tenDigits}).`);
        }
      } catch (err: any) {
        toast.dismiss(toastId);
        console.error("Background WhatsApp dispatch error:", err);
        toast.error("WhatsApp Error", err?.message || "An unexpected error occurred while preparing the report.");
      } finally {
        setIsSendingWhatsApp(false);
      }
    })();
  };

  if (!report || !activeReport) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="inset-0 top-0 left-0 translate-x-0 translate-y-0 max-w-full w-full h-[100dvh] max-h-[100dvh] p-0 m-0 border-0 rounded-none overflow-hidden flex flex-col bg-background" hideClose>
        <DialogHeader className="sr-only">
          <DialogTitle>Print & Layout Preview</DialogTitle>
          <DialogDescription>Customize parameter sequence, interpretation, and letterhead</DialogDescription>
        </DialogHeader>

        {/* ── Hidden print target ── */}
        <div className="sr-only" aria-hidden>
          <div ref={printRef}>
            <ReportSheet report={activeReport} settings={printSettings} hideInterpretation={!showInterpretation} />
          </div>
        </div>

        {/* ── Dedicated WhatsApp Print Target (Always with full Letterhead, rendered on-demand during dispatch) ── */}
        {isSendingWhatsApp && (
          <div style={{ position: "fixed", left: "-99999px", top: "-99999px", opacity: 0, pointerEvents: "none", zIndex: -100 }} aria-hidden>
            <div ref={whatsappPrintRef}>
              <ReportSheet report={activeReport} settings={whatsappPrintSettings} hideInterpretation={!showInterpretation} />
            </div>
          </div>
        )}

        {/* ── Top Bar ── */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between px-3.5 sm:px-6 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-3 sm:py-3.5 bg-background border-b border-border shadow-xs z-10 shrink-0 gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="bg-primary/10 p-2 rounded-lg shrink-0">
              <FileText className="h-4 sm:h-5 w-4 sm:w-5 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap sm:flex-nowrap">
                <h2 className="font-semibold text-xs sm:text-base leading-none text-foreground truncate max-w-[170px] sm:max-w-none">
                  Report Sheet
                </h2>
                <span className="bg-primary/15 text-primary text-[9.5px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0 whitespace-nowrap">
                  Live Customizer
                </span>
              </div>
              <p className="text-[10.5px] sm:text-xs text-muted-foreground mt-0.5 truncate">
                {totalPages} page{totalPages > 1 ? "s" : ""} · Reorder &amp; format parameters
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            {/* Mobile Tab Switcher on < md */}
            <div className="flex md:hidden items-center bg-muted/60 p-1 rounded-xl border border-border w-full mb-0.5">
              <button
                type="button"
                onClick={() => setMobileTab("preview")}
                className={`flex-1 py-1 text-xs font-bold rounded-lg transition-all ${mobileTab === "preview" ? "bg-background text-primary shadow-xs" : "text-muted-foreground"
                  }`}
              >
                Preview Canvas
              </button>
              <button
                type="button"
                onClick={() => setMobileTab("controls")}
                className={`flex-1 py-1 text-xs font-bold rounded-lg transition-all ${mobileTab === "controls" ? "bg-background text-primary shadow-xs" : "text-muted-foreground"
                  }`}
              >
                Reorder &amp; Controls
              </button>
            </div>

            {/* Mobile Action Bar (< sm) with Three Dots Menu */}
            <div className="flex sm:hidden items-center justify-between gap-1.5 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSaveLayout}
                disabled={isSavingLayout}
                className="gap-1.5 border-primary/40 hover:bg-primary/10 text-primary font-bold text-xs shadow-xs cursor-pointer flex-1 h-9"
              >
                {isSavingLayout ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : layoutSavedSuccess ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Save className="h-3.5 w-3.5" />}
                <span>{isSavingLayout ? "Saving..." : layoutSavedSuccess ? "Saved!" : "Save Layout"}</span>
              </Button>
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="cursor-pointer h-9 px-3 text-xs shrink-0">
                Cancel
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-9 px-2.5 cursor-pointer shrink-0" title="More Actions">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onClick={() => handlePrint()} className="gap-2 cursor-pointer text-xs">
                    <Printer className="h-4 w-4 text-primary" />
                    <span>Print Document</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleOpenPdfInNewTab()} disabled={isDownloadingPdf} className="gap-2 cursor-pointer text-xs">
                    <ExternalLink className="h-4 w-4 text-sky-600" />
                    <span>Print PDF (New Tab)</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleDirectDownloadPdf()} disabled={isDownloadingPdf} className="gap-2 cursor-pointer text-xs">
                    <Download className="h-4 w-4 text-emerald-600" />
                    <span>Download PDF</span>
                  </DropdownMenuItem>
                  {canShowWhatsApp && (
                    <DropdownMenuItem onClick={() => handleWhatsApp()} disabled={isSendingWhatsApp} className="gap-2 cursor-pointer text-xs">
                      <Send className="h-4 w-4 text-emerald-500" />
                      <span>Send WhatsApp</span>
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Desktop Full Action Buttons (>= sm) */}
            <div className="hidden sm:flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSaveLayout}
                disabled={isSavingLayout}
                className="gap-1.5 border-primary/40 hover:bg-primary/10 text-primary font-bold text-xs shadow-xs cursor-pointer"
              >
                {isSavingLayout ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : layoutSavedSuccess ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Save className="h-3.5 w-3.5" />}
                <span>{isSavingLayout ? "Saving..." : layoutSavedSuccess ? "Saved!" : "Save Layout"}</span>
              </Button>
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="cursor-pointer">Cancel</Button>
              {canShowWhatsApp && (
                <Button
                  size="sm"
                  onClick={() => handleWhatsApp()}
                  disabled={isSendingWhatsApp}
                  className="gap-1.5 font-bold shadow-xs cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current shrink-0" xmlns="http://www.w3.org/2000/svg">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                  <span>Send WhatsApp</span>
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => handleOpenPdfInNewTab()}
                disabled={isDownloadingPdf}
                className="gap-1.5 font-bold shadow-xs cursor-pointer bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Print PDF</span>
              </Button>
              <Button
                size="sm"
                onClick={() => handleDirectDownloadPdf()}
                disabled={isDownloadingPdf}
                className="gap-1.5 font-bold shadow-xs cursor-pointer bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Download className="h-4 w-4" />
                <span>Download PDF</span>
              </Button>
              <Button size="sm" onClick={() => handlePrint()} className="gap-1.5 font-bold shadow-xs cursor-pointer">
                <Printer className="h-4 w-4" /> Print Document
              </Button>
            </div>
          </div>
        </div>

        {/* ── Main Layout ── */}
        <div className="flex flex-col md:flex-row flex-1 overflow-hidden">

          {/* Sidebar Controls */}
          <div className={`w-full md:w-[350px] shrink-0 bg-card border-b md:border-b-0 md:border-r border-border flex-col overflow-y-auto custom-scrollbar md:max-h-full md:h-full ${mobileTab === "controls" ? "flex flex-1" : "hidden md:flex"}`}>
            <div className="p-5 space-y-6">

              {/* 1. Appearance & Sections */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Sliders className="h-3.5 w-3.5 text-primary" />
                  <span>Appearance & Sections</span>
                </h3>

                {/* Letterhead Switch */}
                <label className="flex items-start gap-3 p-3 border border-border rounded-xl cursor-pointer hover:bg-accent/40 transition-colors bg-background shadow-xs">
                  <Checkbox
                    checked={useCustomLetterpad}
                    onCheckedChange={(v) => setUseCustomLetterpad(Boolean(v))}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-foreground leading-none">Print with Letterhead</p>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      Render with letterhead background and adjusted top/bottom margins.
                    </p>
                  </div>
                </label>

                {/* Interpretation Switch */}
                <label className="flex items-start gap-3 p-3 border border-border rounded-xl cursor-pointer hover:bg-accent/40 transition-colors bg-background shadow-xs">
                  <Checkbox
                    checked={showInterpretation}
                    onCheckedChange={(v) => setShowInterpretation(Boolean(v))}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-foreground leading-none flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-primary" />
                      <span>Clinical Interpretation & Notes</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      Show detailed medical interpretation table and notes at the end of report.
                    </p>
                  </div>
                </label>

                {/* Separate Page per Test Switch */}
                <label className="flex items-start gap-3 p-3 border border-border rounded-xl cursor-pointer hover:bg-accent/40 transition-colors bg-background shadow-xs">
                  <Checkbox
                    checked={separatePagePerTest}
                    onCheckedChange={(v) => setSeparatePagePerTest(Boolean(v))}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-foreground leading-none flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-primary" />
                      <span>Separate Page per Test</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      Starts each test and its medical interpretation cleanly on a separate page.
                    </p>
                  </div>
                </label>
              </div>

              {/* 2. Manage Parameters & Sequence */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    <span>Parameters & Blocks ({blocksList.length})</span>
                  </h3>
                  <span className="text-[10px] text-muted-foreground font-semibold">
                    {blocksList.filter(b => !isBlockEffectivelyHidden(b)).length} active
                  </span>
                </div>

                <div
                  ref={scrollListRef}
                  className="space-y-2 border border-border rounded-xl bg-background p-2 shadow-xs max-h-[380px] overflow-y-auto custom-scrollbar"
                >
                  {blocksList.map((block, idx) => {
                    const isHidden = isBlockEffectivelyHidden(block);
                    const isExpanded = expandedGroupIds.includes(block.id);

                    return (
                      <div
                        key={block.id || idx}
                        draggable
                        onDragStart={(e) => handleDragStart(e, idx)}
                        onDragOver={(e) => handleDragOver(e, idx)}
                        onDrop={(e) => handleDrop(e, idx)}
                        className={`rounded-lg border text-xs transition-all select-none ${draggedBlockIdx === idx
                            ? "opacity-30 border-dashed border-primary bg-primary/5 scale-[0.98]"
                            : isHidden
                              ? "bg-muted/40 border-dashed border-border/70 opacity-60"
                              : block.isGroup
                                ? "bg-primary/5 border-primary/30 hover:border-primary/60 shadow-xs"
                                : "bg-card border-border/80 hover:border-primary/40 shadow-xs"
                          }`}
                      >
                        {/* Block Header Row */}
                        <div className="flex items-center justify-between gap-2 p-2">
                          {/* Left: Drag Grip Handle, Sequence Badge & Title */}
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {/* Drag Grip Handle */}
                            <span
                              className="cursor-grab active:cursor-grabbing p-1 text-muted-foreground hover:text-foreground shrink-0 rounded transition-colors hover:bg-accent/60"
                              title="Hold and drag to reorder"
                            >
                              <GripVertical className="h-4 w-4" />
                            </span>

                            <span className={`h-5 w-5 rounded-md flex items-center justify-center text-[10px] font-bold font-mono shrink-0 ${isHidden
                                ? "bg-muted text-muted-foreground"
                                : block.isGroup
                                  ? "bg-primary/20 text-primary font-extrabold"
                                  : "bg-primary/10 text-primary"
                              }`}>
                              {idx + 1}
                            </span>

                            <div className="truncate min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                {block.isGroup && (
                                  <button
                                    type="button"
                                    onClick={() => toggleGroupExpand(block.id)}
                                    className="p-0.5 hover:bg-primary/10 rounded text-primary transition-transform cursor-pointer"
                                    title={isExpanded ? "Collapse sub-parameters" : "Expand sub-parameters"}
                                  >
                                    <ChevronRight className={`h-3 w-3 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                                  </button>
                                )}
                                <p className={`font-bold truncate text-[11.5px] leading-tight ${isHidden
                                    ? "line-through text-muted-foreground"
                                    : block.isGroup
                                      ? "text-primary"
                                      : "text-foreground"
                                  }`} title={block.name}>
                                  {block.name}
                                </p>
                              </div>
                              {block.isGroup ? (
                                <p className="text-[9.5px] text-primary/80 font-medium mt-0.5 flex items-center gap-1">
                                  <Layers className="h-2.5 w-2.5 inline" /> Group Block ({block.items.length} sub-params)
                                </p>
                              ) : block.unit ? (
                                <p className="text-[9.5px] text-muted-foreground leading-none mt-0.5 font-mono">
                                  Unit: {block.unit}
                                </p>
                              ) : null}
                            </div>
                          </div>

                          {/* Right: Move Up / Down & Visibility Actions */}
                          <div className="flex items-center gap-0.5 shrink-0">
                            {/* Move Up */}
                            <button
                              type="button"
                              onClick={() => moveBlock(idx, "up")}
                              disabled={idx === 0}
                              className="p-1 rounded hover:bg-accent disabled:opacity-20 text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                              title="Move Up"
                            >
                              <ChevronUp className="h-3.5 w-3.5" />
                            </button>

                            {/* Move Down */}
                            <button
                              type="button"
                              onClick={() => moveBlock(idx, "down")}
                              disabled={idx === blocksList.length - 1}
                              className="p-1 rounded hover:bg-accent disabled:opacity-20 text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                              title="Move Down"
                            >
                              <ChevronDown className="h-3.5 w-3.5" />
                            </button>

                            {/* Visibility Toggle / Delete */}
                            <button
                              type="button"
                              onClick={() => toggleBlockVisibility(block.id)}
                              className={`p-1 rounded cursor-pointer transition-colors ${isHidden
                                  ? "text-amber-600 hover:bg-amber-100 dark:hover:bg-amber-950/40"
                                  : "text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                }`}
                              title={isHidden ? "Include in Report" : "Remove / Hide from Report"}
                            >
                              {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </div>

                        {/* Expanded Group Items Preview */}
                        {block.isGroup && isExpanded && (
                          <div className="px-3 pb-2 pt-1 border-t border-primary/20 bg-background/50 space-y-1">
                            {block.items.map((sub, sIdx) => {
                              const subId = sub.test?.id ? String(sub.test.id) : (sub.id || `sub-${sIdx}`);
                              const isSubHidden = isItemEffectivelyHidden(block, sub);
                              return (
                                <div key={sub.id || sIdx} className="flex items-center justify-between text-[10.5px] pl-3 border-l-2 border-primary/30 py-1 hover:bg-accent/30 rounded transition-colors">
                                  <span className={`truncate ${isSubHidden ? "line-through text-muted-foreground/60" : "text-foreground font-medium"}`}>
                                    {sub.test.name}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {sub.test.unit && <span className="font-mono text-[9px] text-muted-foreground/80">{sub.test.unit}</span>}
                                    <button
                                      type="button"
                                      onClick={() => toggleSubItemVisibility(block.id, subId)}
                                      disabled={isHidden}
                                      className={`p-1 rounded cursor-pointer transition-colors ${
                                        isSubHidden
                                          ? "text-amber-600 hover:bg-amber-100 dark:hover:bg-amber-950/40"
                                          : "text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                      }`}
                                      title={isSubHidden ? "Include parameter" : "Hide parameter"}
                                    >
                                      {isSubHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {blocksList.length === 0 && (
                    <p className="text-xs text-muted-foreground italic p-3 text-center">No parameters found.</p>
                  )}
                </div>

                <p className="text-[10.5px] text-muted-foreground leading-snug px-1 pt-1">
                  💡 <strong>Drag & Drop:</strong> Hold <GripVertical className="inline h-3 w-3 text-foreground" /> icon to drag any parameter or entire group (like DLC) up or down. Click <strong className="text-foreground">"Save Layout to Lab Account"</strong> to keep this permanently for your lab.
                </p>
              </div>

              {/* 3. Include Panels (if multiple panels present) */}
              {availableMainTests.length > 1 && (
                <div className="space-y-2.5 pt-2 border-t border-border">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                    <span>Include Panels</span>
                  </h3>
                  <div className="space-y-1 border border-border rounded-xl bg-background shadow-xs overflow-hidden p-1.5">
                    {availableMainTests.map(testName => (
                      <label key={testName} className="flex items-center gap-2.5 p-2 rounded-lg cursor-pointer hover:bg-accent/40 transition-colors group">
                        <Checkbox
                          checked={!excludedMainTests.includes(testName)}
                          onCheckedChange={(checked) => {
                            if (checked) setExcludedMainTests(p => p.filter(t => t !== testName));
                            else setExcludedMainTests(p => [...p, testName]);
                          }}
                        />
                        <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate select-none" title={testName}>
                          {testName}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

            </div>

            {/* ✨ Generate AI Smart Report Button (Bottom Left) */}
            {canShowSmartReport && (
              <div className="p-3 border-t border-border bg-background/60 shrink-0">
                <Button
                  type="button"
                  onClick={() => {
                    if (report?.id) {
                      setIsGeneratingAiReport(true);
                    }
                  }}
                  disabled={isGeneratingAiReport}
                  className="w-full h-11 relative overflow-hidden gap-2 font-bold text-xs bg-gradient-to-r from-sky-600 via-indigo-600 to-purple-600 hover:from-sky-700 hover:via-indigo-700 hover:to-purple-700 text-white cursor-pointer shadow-md rounded-xl transition-all group disabled:opacity-75"
                >
                  {isGeneratingAiReport ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-amber-300 animate-pulse group-hover:scale-110 transition-transform" />
                  )}
                  <span className="tracking-tight">
                    {isGeneratingAiReport ? "Synthesizing AI Smart Report..." : "✨ Generate AI Smart Report"}
                  </span>
                </Button>
              </div>
            )}
          </div>

          {/* ── Preview Pane ── */}
          <div
            ref={containerRef}
            className={`flex-1 overflow-auto sheet-pan-canvas bg-zinc-200 dark:bg-zinc-900/90 justify-center items-start py-4 sm:py-8 px-2 sm:px-4 custom-scrollbar shadow-inner relative ${
              mobileTab === "preview"
                ? "flex z-10"
                : "max-md:fixed max-md:inset-0 max-md:opacity-0 max-md:pointer-events-none max-md:-z-50 md:flex"
            }`}
          >
            {/* Shimmer Effect Skeleton while Report Pre-warms and Renders */}
            {!isPreviewReady && (
              <div className="absolute top-4 sm:top-8 left-1/2 -translate-x-1/2 z-20 transition-opacity duration-300 pointer-events-none">
                <ReportPreviewShimmer scale={previewScale} />
              </div>
            )}

            {/* Actual Live Measured Report Preview */}
            <div
              className={`transition-opacity duration-300 ${
                isPreviewReady ? "opacity-100" : "opacity-0"
              }`}
            >
              {printSettings && (
                <PaginatedReportPreview
                  report={activeReport}
                  settings={printSettings}
                  scale={previewScale}
                  hideInterpretation={!showInterpretation}
                  onPageCount={setTotalPages}
                />
              )}
            </div>
          </div>

        </div>

        {/* WhatsApp QR Pairing Dialog Modal */}
        <WhatsAppQrDialog
          open={isQrModalOpen}
          onOpenChange={setIsQrModalOpen}
          onConnected={() => handleWhatsApp()}
        />
      </DialogContent>

      <AiReportGenerationModal
        isOpen={isGeneratingAiReport}
        patientName={report?.patient?.name}
        customId={report?.customId || report?.custom_id}
        onComplete={() => {
          router.push(`/dashboard/reports/${report.id}/smart-report`);
        }}
      />
    </Dialog>
  );
}
