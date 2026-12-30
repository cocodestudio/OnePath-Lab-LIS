"use client";

import React from "react";
import Check from "@icons-d2/react/icons/check-linear";
import Edit2 from "@icons-d2/react/icons/pen-linear";
import Trash2 from "@icons-d2/react/icons/trash-bin-trash-linear";

interface IntakeManageItemActionsProps {
  isDefault: boolean;
  canModify: boolean;
  onSetDefault: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function IntakeManageItemActions({
  isDefault,
  canModify,
  onSetDefault,
  onEdit,
  onDelete,
}: IntakeManageItemActionsProps) {
  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={onSetDefault}
        className={`px-2 py-1 rounded-md text-[10.5px] font-bold border transition-colors cursor-pointer inline-flex items-center gap-1 ${
          isDefault
            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35"
            : "bg-background text-muted-foreground border-border hover:border-primary/40 hover:text-primary hover:bg-primary/5"
        }`}
        title={isDefault ? "Currently set as By Default" : "Set as By Default in dropdown"}
      >
        {isDefault && <Check className="h-3 w-3 shrink-0" />}
        <span>{isDefault ? "By Default" : "Set Default"}</span>
      </button>

      {canModify && (
        <>
          <button
            type="button"
            onClick={onEdit}
            className="p-1 text-muted-foreground hover:text-foreground rounded cursor-pointer"
            title="Edit"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="p-1 text-destructive hover:bg-destructive/10 rounded cursor-pointer"
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </>
      )}
    </div>
  );
}
