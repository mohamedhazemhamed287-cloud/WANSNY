import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'inline' | 'menu' | 'footer';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'inline' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const baseClass =
    variant === 'menu'
      ? 'flex min-h-[46px] w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-right font-[\'Cairo\'] text-sm font-bold text-[#27613D] hover:bg-[#FFF4E6]'
      : variant === 'footer'
      ? 'inline-flex cursor-pointer items-center gap-1.5 font-semibold text-[#27613D] hover:text-[#1F4F31]'
      : 'inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#27613D]/10 px-3 py-1.5 font-[\'Cairo\'] text-xs font-bold text-[#27613D] transition-colors hover:bg-[#27613D]/15 whitespace-nowrap shrink-0';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseClass}>
        <Download className="h-4 w-4 shrink-0" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setShowIOSGuide(true)} className={baseClass}>
          <Share className="h-4 w-4 shrink-0" />
          <span>تثبيت على iPhone</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              dir="rtl"
              className="w-full max-w-sm rounded-3xl bg-white p-6 text-right shadow-xl ring-1 ring-[#263329]/10"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 id="ios-install-title" className="font-['Cairo'] text-lg font-bold text-[#263329]">
                  تثبيت ونسني على iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="إغلاق"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#5A6A5E] hover:bg-[#FFF4E6]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#5A6A5E]">
                <li>1. اضغط على زر <strong>المشاركة (Share)</strong> في شريط Safari.</li>
                <li>2. مرّر لأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
                <li>3. اضغط <strong>إضافة</strong> ليظهر تطبيق ونسني على جهازك.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full cursor-pointer rounded-2xl bg-[#F58220] py-2 font-['Cairo'] text-sm font-bold text-white hover:bg-[#E86A0A]"
              >
                فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
