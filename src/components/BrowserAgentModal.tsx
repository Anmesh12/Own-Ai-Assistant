import React from "react";
import { Globe, X, ExternalLink, RefreshCw, CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";

export interface BrowserAgentState {
  isOpen: boolean;
  activeUrl?: string;
  title?: string;
  screenshot?: string; // base64
  status: "idle" | "running" | "completed" | "error";
  actionLog: Array<{ time: string; action: string; details?: string; success?: boolean }>;
}

interface BrowserAgentModalProps {
  state: BrowserAgentState;
  onClose: () => void;
  onRefresh?: () => void;
}

export const BrowserAgentModal: React.FC<BrowserAgentModalProps> = ({
  state,
  onClose,
  onRefresh
}) => {
  if (!state.isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in select-none">
      <div 
        className="w-full max-w-3xl bg-[#090d16] border border-indigo-500/30 rounded-3xl shadow-[0_0_80px_rgba(99,102,241,0.3)] flex flex-col max-h-[85vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Globe className="w-4 h-4 animate-spin-slow" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-white font-display">
                  Ada Browser Agent
                </h3>
                <span className={`text-[9px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                  state.status === "running"
                    ? "bg-amber-500/10 text-amber-300 border-amber-500/20 animate-pulse"
                    : state.status === "completed"
                    ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
                    : state.status === "error"
                    ? "bg-red-500/10 text-red-300 border-red-500/20"
                    : "bg-slate-800 text-slate-400 border-white/5"
                }`}>
                  {state.status.toUpperCase()}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate max-w-sm">
                {state.title || "Headless Playwright Automation Session"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                onClick={onRefresh}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 transition-colors"
                title="Refresh page screenshot"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Address Bar */}
        <div className="px-4 py-2.5 bg-black/40 border-b border-white/5 flex items-center gap-2 text-xs font-mono text-slate-300">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate flex-1 text-slate-400">
            {state.activeUrl || "about:blank"}
          </span>
          {state.activeUrl && (
            <a
              href={state.activeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-400 hover:text-indigo-300 flex items-center gap-1 text-[11px]"
              title="Open in your browser"
            >
              Open Tab <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        {/* Body Viewport */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 custom-scrollbar">
          {/* Screenshot Viewport */}
          <div className="w-full h-72 sm:h-80 bg-black/60 rounded-2xl border border-white/10 overflow-hidden relative flex items-center justify-center">
            {state.screenshot ? (
              <img
                src={`data:image/jpeg;base64,${state.screenshot}`}
                alt="Browser Viewport"
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-6 text-slate-500 text-xs">
                <Globe className="w-8 h-8 mb-2 opacity-40 animate-pulse" />
                <p>Waiting for page navigation...</p>
              </div>
            )}
            
            <div className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-black/70 border border-white/10 text-[9px] font-mono text-slate-300 backdrop-blur-md">
              LIVE VIEWPORT (1280×800)
            </div>
          </div>

          {/* Action History Log */}
          <div className="flex flex-col gap-2">
            <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-slate-400">
              Agent Action Log & Verification
            </span>

            <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar pr-1">
              {state.actionLog.length === 0 ? (
                <p className="text-xs text-slate-600 font-mono">No actions performed yet.</p>
              ) : (
                state.actionLog.map((log, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded-xl bg-white/[0.02] border border-white/5 flex items-start gap-2.5 text-xs font-mono"
                  >
                    {log.success !== false ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-200">{log.action}</span>
                        <span className="text-[9px] text-slate-500">{log.time}</span>
                      </div>
                      {log.details && (
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                          {log.details}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-white/10 flex items-center justify-between text-[10px] font-mono text-slate-500 bg-white/[0.01]">
          <span>AUTONOMOUS ENGINE: PLAYWRIGHT CHROMIUM + ACTION VERIFICATION</span>
          <span>MULTI-STEP COMPLIANT</span>
        </div>
      </div>
    </div>
  );
};
