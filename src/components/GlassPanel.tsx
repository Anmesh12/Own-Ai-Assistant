import React from "react";
import { Activity, Sparkles, AlertCircle, Heart, Brain } from "lucide-react";
import { VoiceState, AppTheme } from "../types";

interface GlassPanelProps {
  state: VoiceState;
  logs: { id: string; timestamp: string; message: string; type: string }[];
  errorMessage: string;
  memoryCount?: number;
  onOpenMemoryVault?: () => void;
  theme?: AppTheme;
}

export default function GlassPanel({ 
  state, 
  logs, 
  errorMessage, 
  memoryCount = 0, 
  onOpenMemoryVault,
  theme = "deep-space"
}: GlassPanelProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full mt-4" id="ada-info-bento-grid">
      {/* Bio / Personality Panel */}
      <div 
        className={`backdrop-blur-xl rounded-2xl p-5 flex flex-col justify-between transition-all duration-300 ${
          theme === "light-glass"
            ? "bg-white/70 border border-white/80 shadow-[0_12px_36px_rgba(31,38,135,0.08),inset_0_1px_0_rgba(255,255,255,0.9)] hover:bg-white/85 text-slate-800"
            : theme === "high-contrast"
            ? "bg-black border-2 border-white text-white shadow-[0_0_25px_rgba(255,255,255,0.2)]"
            : "bg-[#0d1527]/20 border border-white/5 hover:bg-[#0d1527]/35 hover:border-white/10 shadow-[0_0_30px_rgba(0,0,0,0.4)] text-slate-300"
        }`}
        id="ada-bio-panel"
      >
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className={`w-4 h-4 ${theme === "light-glass" ? "text-fuchsia-600" : theme === "high-contrast" ? "text-yellow-300" : "text-fuchsia-400"}`} />
              <h3 className={`text-xs font-bold tracking-[0.15em] font-display uppercase ${
                theme === "light-glass" ? "text-fuchsia-700 font-extrabold" : theme === "high-contrast" ? "text-yellow-300 font-extrabold" : "text-fuchsia-300"
              }`}>Meet Ada</h3>
            </div>
            {onOpenMemoryVault && (
              <button
                onClick={onOpenMemoryVault}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-all text-[10px] font-mono font-semibold group cursor-pointer ${
                  theme === "light-glass"
                    ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 shadow-sm"
                    : theme === "high-contrast"
                    ? "bg-black border border-white text-white hover:bg-white hover:text-black font-bold"
                    : "bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/20"
                }`}
                title="View what Ada remembers about you"
              >
                <Brain className="w-3 h-3 group-hover:scale-110 transition-transform" />
                <span>Memory Vault ({memoryCount})</span>
              </button>
            )}
          </div>
          <p className={`text-sm leading-relaxed ${theme === "light-glass" ? "text-slate-600 font-normal" : theme === "high-contrast" ? "text-white font-medium" : "text-gray-400"}`}>
            Ada is a playful, witty, and charming female AI companion. Powered by Gemini, she speaks and listens with genuine emotional pacing, low latency, and lifelong persistent memory across your conversations.
          </p>
        </div>
        
        <div className={`mt-4 pt-3 flex items-center justify-between text-xs border-t ${
          theme === "light-glass" ? "border-slate-200/70 text-slate-500" : theme === "high-contrast" ? "border-white/40 text-white" : "border-white/5 text-gray-500"
        }`}>
          <span className="flex items-center gap-1">
            <Heart className={`w-3.5 h-3.5 ${theme === "light-glass" ? "text-rose-500 fill-rose-500/20" : "text-fuchsia-500 fill-fuchsia-500/10"}`} /> Active Session
          </span>
          <span className={`font-mono px-2.5 py-0.5 rounded-full text-[10px] tracking-wider font-semibold border ${
            theme === "light-glass"
              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
              : theme === "high-contrast"
              ? "bg-black text-yellow-300 border-white font-bold"
              : "bg-indigo-500/10 text-indigo-300 border-indigo-500/20"
          }`}>
            VOICE MODE
          </span>
        </div>
      </div>

      {/* Connection and Session Logs */}
      <div 
        className={`backdrop-blur-xl rounded-2xl p-5 flex flex-col transition-all duration-300 h-[200px] ${
          theme === "light-glass"
            ? "bg-white/70 border border-white/80 shadow-[0_12px_36px_rgba(31,38,135,0.08),inset_0_1px_0_rgba(255,255,255,0.9)] hover:bg-white/85 text-slate-800"
            : theme === "high-contrast"
            ? "bg-black border-2 border-white text-white shadow-[0_0_25px_rgba(255,255,255,0.2)]"
            : "bg-[#0d1527]/20 border border-white/5 hover:bg-[#0d1527]/35 hover:border-white/10 shadow-[0_0_30px_rgba(0,0,0,0.4)] text-slate-300"
        }`}
        id="ada-logs-panel"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Activity className={`w-4 h-4 ${theme === "light-glass" ? "text-indigo-600" : theme === "high-contrast" ? "text-cyan-300" : "text-indigo-400"}`} />
            <h3 className={`text-xs font-bold tracking-[0.15em] font-display uppercase ${
              theme === "light-glass" ? "text-indigo-700 font-extrabold" : theme === "high-contrast" ? "text-cyan-300 font-extrabold" : "text-indigo-300"
            }`}>System Diagnostics</h3>
          </div>
          <span className={`text-[10px] font-mono ${theme === "light-glass" ? "text-slate-500 font-semibold" : theme === "high-contrast" ? "text-white font-bold" : "text-slate-500"}`}>
            REALTIME BRIDGE
          </span>
        </div>

        {errorMessage ? (
          <div className={`flex-1 flex flex-col justify-center items-center text-center p-2 rounded-xl animate-pulse border ${
            theme === "light-glass"
              ? "bg-red-50 border-red-200 text-red-700"
              : theme === "high-contrast"
              ? "bg-black border-2 border-red-500 text-red-400 font-bold"
              : "bg-red-950/20 border-red-500/20 text-red-200"
          }`} id="diagnostic-error">
            <AlertCircle className="w-8 h-8 text-red-500 mb-1.5" />
            <p className="text-xs max-w-[250px] font-medium leading-relaxed">{errorMessage}</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar" id="diagnostic-logs-list">
            {logs.length === 0 ? (
              <div className={`h-full flex items-center justify-center text-center text-xs ${
                theme === "light-glass" ? "text-slate-500" : theme === "high-contrast" ? "text-white" : "text-slate-500"
              }`}>
                <p>System idle. Click power to wake Ada.</p>
              </div>
            ) : (
              logs.map((log) => {
                let badgeClass = "bg-white/[0.02] text-slate-400 border-white/5";
                if (theme === "light-glass") {
                  badgeClass = 
                    log.type === "success"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200 shadow-sm"
                      : log.type === "warning"
                      ? "bg-amber-50 text-amber-800 border-amber-200 shadow-sm"
                      : log.type === "error"
                      ? "bg-red-50 text-red-800 border-red-200 shadow-sm"
                      : log.type === "tool"
                      ? "bg-indigo-50 text-indigo-800 border-indigo-200 shadow-sm"
                      : "bg-slate-50/90 text-slate-700 border-slate-200/80 shadow-sm";
                } else if (theme === "high-contrast") {
                  badgeClass = 
                    log.type === "success"
                      ? "bg-black text-emerald-300 border border-emerald-400 font-semibold"
                      : log.type === "warning"
                      ? "bg-black text-yellow-300 border border-yellow-400 font-semibold"
                      : log.type === "error"
                      ? "bg-black text-red-400 border border-red-500 font-semibold"
                      : log.type === "tool"
                      ? "bg-black text-cyan-300 border border-cyan-400 font-semibold"
                      : "bg-black text-white border border-white/40";
                } else {
                  badgeClass = 
                    log.type === "success" 
                      ? "bg-emerald-500/5 text-emerald-300 border-emerald-500/10" 
                      : log.type === "warning"
                      ? "bg-yellow-500/5 text-yellow-300 border-yellow-500/10"
                      : log.type === "error"
                      ? "bg-red-500/5 text-red-300 border-red-500/10"
                      : log.type === "tool"
                      ? "bg-indigo-500/5 text-indigo-300 border-indigo-500/10"
                      : "bg-white/[0.02] text-slate-400 border-white/5";
                }

                return (
                  <div 
                    key={log.id} 
                    className={`text-[11px] font-mono py-1 px-2 rounded flex justify-between gap-2 border ${badgeClass}`}
                  >
                    <span className="truncate flex-1 font-medium">
                      {log.type === "tool" ? "🧠 " : ""}
                      {log.message}
                    </span>
                    <span className={`text-[9px] shrink-0 self-center ${
                      theme === "light-glass" ? "text-slate-500 font-semibold" : theme === "high-contrast" ? "text-white" : "text-slate-500"
                    }`}>{log.timestamp}</span>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
