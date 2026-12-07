"use client";

import React from "react";
import { AppModal } from "@/components/shared/modal/AppModal";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Info, Trash2 } from "lucide-react";

export type ConfirmVariant = "danger" | "warning" | "info";

interface ConfirmDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  onConfirm: () => void;
  isLoading?: boolean;
  variant?: ConfirmVariant;
  confirmText?: string;
  cancelText?: string;
}

export function ConfirmDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  onConfirm,
  isLoading = false,
  variant = "danger",
  confirmText = "Hapus",
  cancelText = "Batal",
}: ConfirmDialogProps) {
  const isDanger = variant === "danger";
  const isWarning = variant === "warning";

  return (
    <AppModal
      open={isOpen}
      onOpenChange={(next) => {
        if (!isLoading) onOpenChange(next);
      }}
      size="xs"
      mobileBehavior="center"
      testId="confirm-dialog"
      icon={
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            isDanger
              ? "bg-rose-100 text-rose-600"
              : isWarning
              ? "bg-amber-100 text-amber-600"
              : "bg-blue-100 text-blue-600"
          }`}
        >
          {isDanger ? (
            <Trash2 className="h-4 w-4" />
          ) : isWarning ? (
            <AlertTriangle className="h-4 w-4" />
          ) : (
            <Info className="h-4 w-4" />
          )}
        </div>
      }
      title={title}
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
            className="w-full sm:w-auto bg-white"
          >
            {cancelText}
          </Button>
          <Button
            type="button"
            variant={isDanger ? "destructive" : "default"}
            onClick={onConfirm}
            disabled={isLoading}
            className={`w-full sm:w-auto font-bold ${
              isWarning ? "bg-amber-600 text-white hover:bg-amber-700" : ""
            }`}
          >
            {isLoading ? "Memproses..." : confirmText}
          </Button>
        </div>
      }
    >
      <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
        {description}
      </p>
    </AppModal>
  );
}
