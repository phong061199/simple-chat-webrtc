import React from 'react';
import { Info } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export const Toast: React.FC<ToastProps> = ({ message }) => {
  if (!message) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-200">
      <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900/95 text-white shadow-xl border border-slate-700/60 backdrop-blur-md text-xs font-semibold max-w-sm">
        <Info className="w-4 h-4 text-blue-400 shrink-0" />
        <span>{message}</span>
      </div>
    </div>
  );
};
