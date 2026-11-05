import React, { useEffect, useRef } from "react";
import { Camera, Monitor, X, Eye, Maximize2, Minimize2 } from "lucide-react";

interface VisionPreviewProps {
  cameraStream: MediaStream | null;
  isScreenSharing: boolean;
  onStopCamera: () => void;
  onStopScreen: () => void;
}

export const VisionPreview: React.FC<VisionPreviewProps> = ({
  cameraStream,
  isScreenSharing,
  onStopCamera,
  onStopScreen
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [minimized, setMinimized] = React.useState(false);

  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraStream]);

  if (!cameraStream && !isScreenSharing) return null;

  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col gap-2 items-end animate-fade-in select-none">
      {/* Screen Sharing Active Pill */}
      {isScreenSharing && (
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#090d16]/95 border border-emerald-500/30 backdrop-blur-xl shadow-[0_0_30px_rgba(16,185,129,0.2)]">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </span>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-emerald-300 flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5" /> Screen Active
            </span>
            <span className="text-[10px] text-slate-400">Ada is viewing your desktop</span>
          </div>
          <button
            onClick={onStopScreen}
            className="ml-2 px-2 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/20 text-[10px] font-mono transition-colors"
            title="Stop Screen Sharing"
          >
            Stop
          </button>
        </div>
      )}

      {/* Floating Camera Picture-in-Picture */}
      {cameraStream && (
        <div className={`transition-all duration-300 rounded-3xl overflow-hidden bg-[#0a0e1a]/95 border border-fuchsia-500/30 backdrop-blur-2xl shadow-[0_0_50px_rgba(217,70,239,0.25)] flex flex-col ${
          minimized ? "w-48 h-12" : "w-64 sm:w-72 h-48 sm:h-52"
        }`}>
          {/* Header Bar */}
          <div className="px-3.5 py-2 bg-black/40 border-b border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-fuchsia-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-fuchsia-500"></span>
              </span>
              <span className="text-[10px] font-mono font-bold tracking-wider text-fuchsia-300 flex items-center gap-1">
                <Camera className="w-3 h-3" /> Camera Feed
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setMinimized(!minimized)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
                title={minimized ? "Expand preview" : "Minimize preview"}
              >
                {minimized ? <Maximize2 className="w-3 h-3" /> : <Minimize2 className="w-3 h-3" />}
              </button>
              <button
                onClick={onStopCamera}
                className="p-1 rounded-md text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                title="Stop Camera"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Video Preview Viewport */}
          {!minimized && (
            <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover transform -scale-x-100"
              />
              <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/60 border border-white/10 text-[9px] font-mono text-slate-300 flex items-center gap-1 backdrop-blur-md">
                <Eye className="w-2.5 h-2.5 text-fuchsia-400" /> 1 FPS Stream
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
