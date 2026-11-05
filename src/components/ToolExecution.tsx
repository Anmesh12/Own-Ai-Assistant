import React, { useEffect, useState } from "react";
import { Globe, ExternalLink, Sparkles, CheckCircle2 } from "lucide-react";
import { ToolCall } from "../types";

interface ToolExecutionProps {
  toolCall: ToolCall | null;
  onComplete: (id: string, name: string, output: any) => void;
}

export default function ToolExecution({ toolCall, onComplete }: ToolExecutionProps) {
  const [countdown, setCountdown] = useState<number>(3);
  const [status, setStatus] = useState<"pending" | "executed" | "error">("pending");

  useEffect(() => {
    if (!toolCall) {
      setCountdown(3);
      setStatus("pending");
      return;
    }

    if (toolCall.name === "openWebsite") {
      const url = toolCall.args.url;
      if (!url) {
        setStatus("error");
        onComplete(toolCall.id, toolCall.name, { error: "No URL provided" });
        return;
      }

      // Start a countdown before auto-opening
      const timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            // Execute the browser action
            try {
              const formattedUrl = url.startsWith("http") ? url : `https://${url}`;
              window.open(formattedUrl, "_blank");
              setStatus("executed");
              onComplete(toolCall.id, toolCall.name, { 
                success: true, 
                message: `Successfully opened ${toolCall.args.name || url}` 
              });
            } catch (err: any) {
              console.error("Popup block error:", err);
              setStatus("error");
              onComplete(toolCall.id, toolCall.name, { 
                success: false, 
                error: "Popup blocker prevented auto-open, user can click to launch." 
              });
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    } else {
      // Unknown tool fallback
      setStatus("error");
      onComplete(toolCall.id, toolCall.name, { error: `Unsupported tool: ${toolCall.name}` });
    }
  }, [toolCall]);

  if (!toolCall) return null;

  const url = toolCall.args.url || "";
  const name = toolCall.args.name || url;
  const formattedUrl = url.startsWith("http") ? url : `https://${url}`;

  return (
    <div 
      className="backdrop-blur-2xl bg-purple-500/10 border border-purple-500/20 rounded-2xl p-5 shadow-2xl relative overflow-hidden transition-all duration-500 w-full animate-fade-in"
      id="tool-execution-overlay"
    >
      {/* Luminous background blur accent */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 blur-2xl rounded-full" />

      <div className="flex items-start gap-4">
        <div className="bg-purple-500/20 p-3 rounded-xl border border-purple-500/30 text-purple-300">
          <Globe className="w-6 h-6 animate-pulse" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-purple-400 animate-spin-slow" />
            <h4 className="text-sm font-semibold text-purple-200 tracking-wide uppercase">
              Ada Tool Triggered
            </h4>
          </div>

          <p className="text-sm text-gray-200 font-medium mt-1 truncate">
            {toolCall.name === "openWebsite" ? `Opening ${name}` : `Executing ${toolCall.name}`}
          </p>

          <p className="text-xs text-gray-400 font-mono mt-0.5 truncate select-all">
            {url}
          </p>

          <div className="mt-4 flex items-center gap-3">
            {status === "pending" ? (
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-yellow-400 animate-ping" />
                <span className="text-xs text-yellow-300 font-mono">
                  Launching in {countdown}s...
                </span>
              </div>
            ) : status === "executed" ? (
              <div className="flex items-center gap-1.5 text-xs text-teal-400 font-medium">
                <CheckCircle2 className="w-4 h-4" />
                <span>Launched website successfully</span>
              </div>
            ) : (
              <span className="text-xs text-red-400 font-medium">
                Popup blocked. Please click button to open manually.
              </span>
            )}

            <a
              href={formattedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors border border-purple-400/20 shadow-lg shrink-0"
              onClick={() => {
                setStatus("executed");
                onComplete(toolCall.id, toolCall.name, { success: true, clicked: true });
              }}
            >
              Open Link <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
