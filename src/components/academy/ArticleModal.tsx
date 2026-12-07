"use client";

import React from "react";
import { AppModal } from "@/components/shared/modal/AppModal";
import { DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X, Clock, Sparkles, BookOpen, CheckCircle2, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { AcademyArticle } from "@/data/academy";
import { AcademyMarkdownRenderer } from "@/components/academy/AcademyMarkdownRenderer";

interface ArticleModalProps {
  selectedArticle: AcademyArticle | null;
  setSelectedArticle: (art: AcademyArticle | null) => void;
}

export function ArticleModal({ selectedArticle, setSelectedArticle }: ArticleModalProps) {
  if (!selectedArticle) return null;

  return (
    <AppModal
      open={!!selectedArticle}
      onOpenChange={(open) => {
        if (!open) setSelectedArticle(null);
      }}
      size="2xl"
      testId="article-modal"
      customHeader={
        <div className="bg-white/95 backdrop-blur-md border-b border-slate-100 px-4 sm:px-6 pr-14 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-black uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
              {selectedArticle.categoryLabel}
            </span>
            <span className="text-slate-400 text-[10px] flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {selectedArticle.readTime}
            </span>
          </div>
        </div>
      }
      bodyClassName="px-4 sm:px-6 py-4 space-y-3.5 text-xs"
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedArticle(null)}
            className="touch-press text-xs h-8 px-3"
          >
            Tutup
          </Button>

          {selectedArticle.actionLink && (
            <Link href={selectedArticle.actionLink.href}>
              <Button
                size="sm"
                className="touch-press bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1 text-xs h-8 px-3"
              >
                <span>{selectedArticle.actionLink.label}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          )}
        </div>
      }
    >
          <DialogTitle className="text-base sm:text-lg font-black text-slate-900 leading-snug">
            {selectedArticle.title}
          </DialogTitle>

          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3 space-y-1.5">
            <h4 className="font-extrabold text-emerald-950 text-xs flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              <span>Poin Kunci:</span>
            </h4>
            <ul className="space-y-1 pl-0.5">
              {selectedArticle.keyTakeaways.map((point, idx) => (
                <li key={idx} className="flex items-start gap-1.5 text-slate-700 text-[11px]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {selectedArticle.caseStudy && (
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3 space-y-1.5">
              <h4 className="font-extrabold text-amber-950 text-xs flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-amber-600" />
                <span>{selectedArticle.caseStudy.title}</span>
              </h4>
              <p className="text-slate-600 leading-relaxed italic text-[11px]">
                &ldquo;{selectedArticle.caseStudy.scenario}&rdquo;
              </p>
              <div className="bg-white p-2.5 rounded-lg border border-amber-200 text-slate-800 space-y-0.5 font-mono text-[10px]">
                <strong className="text-amber-900 block font-sans text-[11px]">Simulasi:</strong>
                <p>{selectedArticle.caseStudy.calculation}</p>
              </div>
              <p className="text-amber-900 font-semibold leading-tight text-[11px]">
                🎯 <strong>Pelajaran:</strong> {selectedArticle.caseStudy.lesson}
              </p>
            </div>
          )}

          <div className="py-1">
            <AcademyMarkdownRenderer content={selectedArticle.content} />
          </div>
    </AppModal>
  );
}
