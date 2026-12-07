"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOverlayBackGuard } from "@/hooks/useOverlayBackGuard";

/**
 * Enhanced Dialog Root dengan dukungan otomatis Back / Swipe-Back di seluruh aplikasi.
 * Setiap modal yang memakai <Dialog open={...} onOpenChange={...}> akan otomatis:
 * - Menutup modal saat user menekan tombol Back HP atau swipe-back (tetap di halaman sebelumnya)
 * - Membersihkan entry history saat ditutup via tombol X / Batal / Simpan
 */
const Dialog: React.FC<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Root>> = ({
  open,
  defaultOpen,
  onOpenChange,
  ...props
}) => {
  const [internalOpen, setInternalOpen] = React.useState(Boolean(defaultOpen));
  const isControlled = open !== undefined;
  const currentOpen = isControlled ? Boolean(open) : internalOpen;

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!isControlled) {
        setInternalOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [isControlled, onOpenChange]
  );

  useOverlayBackGuard(currentOpen, () => {
    handleOpenChange(false);
  });

  return (
    <DialogPrimitive.Root
      open={isControlled ? open : internalOpen}
      onOpenChange={handleOpenChange}
      {...props}
    />
  );
};

const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

export interface DialogContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  hideCloseButton?: boolean;
  mobileBehavior?: "sheet" | "center";
  viewportClassName?: string;
}

/**
 * Viewport-Bounded DialogContent (Anti-Potong Keyboard & Native Bottom-Sheet di HP).
 * - HP (< 640px): Default menempel manis di bawah layar (sheet) dengan max-h-[92dvh] & safe-area-bottom.
 * - Tablet & Desktop (>= 640px): Terpusat presisi tanpa transform translate(-50%, -50%) yang sering memotong header.
 */
const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(
  (
    {
      className,
      children,
      hideCloseButton = false,
      mobileBehavior = "sheet",
      viewportClassName,
      ...props
    },
    ref
  ) => (
    <DialogPortal>
      <DialogOverlay />
      <div
        className={cn(
          "fixed inset-0 z-50 flex justify-center pointer-events-none",
          mobileBehavior === "sheet"
            ? "items-end sm:items-center p-0 sm:p-4 md:p-6"
            : "items-center p-3 sm:p-4 md:p-6",
          viewportClassName
        )}
      >
        <DialogPrimitive.Content
          ref={ref}
          className={cn(
            "pointer-events-auto relative flex flex-col w-full max-w-lg border border-slate-200 bg-white shadow-2xl duration-200",
            mobileBehavior === "sheet"
              ? "max-h-[92dvh] sm:max-h-[88dvh] rounded-t-3xl sm:rounded-3xl border-b-0 sm:border-b"
              : "max-h-[90dvh] sm:max-h-[88dvh] rounded-2xl sm:rounded-3xl",
            "overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]",
            "gap-4 p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-6",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            mobileBehavior === "sheet"
              ? "data-[state=closed]:slide-out-to-bottom-4 data-[state=open]:slide-in-from-bottom-4 sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=closed]:zoom-out-95 sm:data-[state=open]:zoom-in-95"
              : "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
            className
          )}
          {...props}
        >
          {children}
          {!hideCloseButton && (
            <DialogPrimitive.Close
              className="touch-press absolute right-3 top-3 sm:right-4 sm:top-4 z-30 flex h-8 w-8 items-center justify-center rounded-xl bg-white/90 backdrop-blur-xs text-slate-500 shadow-xs ring-1 ring-slate-200/80 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:pointer-events-none cursor-pointer"
              aria-label="Tutup modal"
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Tutup</span>
            </DialogPrimitive.Close>
          )}
        </DialogPrimitive.Content>
      </div>
    </DialogPortal>
  )
);
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col space-y-1 text-left pr-9 shrink-0",
      className
    )}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";

const DialogBody = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]",
      className
    )}
    {...props}
  />
);
DialogBody.displayName = "DialogBody";

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-2 shrink-0",
      className
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-sm sm:text-base font-extrabold leading-snug tracking-tight text-slate-900",
      className
    )}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-xs text-slate-500 leading-relaxed", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
