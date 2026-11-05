import React, { useEffect, useRef } from "react";
import { VoiceState, AppTheme } from "../types";

interface AdaVisualizerProps {
  state: VoiceState;
  analyser: AnalyserNode | null;
  theme?: AppTheme;
}

export default function AdaVisualizer({ state, analyser, theme = "deep-space" }: AdaVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const phaseRef = useRef<number>(0);
  const smoothedRms = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Resize observer to handle fluid responsiveness
    const resizeCanvas = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      canvas.width = (rect?.width || 350) * window.devicePixelRatio;
      canvas.height = (rect?.height || 350) * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(() => resizeCanvas());
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    const draw = () => {
      const w = canvas.width / window.devicePixelRatio;
      const h = canvas.height / window.devicePixelRatio;
      ctx.clearRect(0, 0, w, h);

      // 1. Compute Audio Volume Level (RMS)
      let volume = 0;
      if (analyser && (state === "listening" || state === "speaking")) {
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyser.getByteTimeDomainData(dataArray);

        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          const v = (dataArray[i] - 128) / 128;
          sum += v * v;
        }
        volume = Math.sqrt(sum / bufferLength);
      }

      // Smooth volume transitions
      smoothedRms.current = smoothedRms.current * 0.85 + volume * 0.15;
      const rms = smoothedRms.current;

      // 2. Increment wave phases
      const speed = state === "speaking" ? 0.08 : state === "listening" ? 0.15 : 0.02;
      phaseRef.current += speed;
      const phase = phaseRef.current;

      // Center coordinates
      const centerY = h / 2;
      const centerX = w / 2;
      const maxRadius = Math.min(w, h) * 0.42;

      // Add a futuristic glowing radial aura
      const glowGrad = ctx.createRadialGradient(centerX, centerY, 10, centerX, centerY, maxRadius * 1.2);
      if (state === "speaking") {
        // Ada speaking: luxurious violet/magenta glow
        glowGrad.addColorStop(0, "rgba(168, 85, 247, 0.12)");
        glowGrad.addColorStop(0.5, "rgba(236, 72, 153, 0.05)");
        glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else if (state === "listening") {
        // User speaking (listening): electric neon teal glow
        glowGrad.addColorStop(0, "rgba(20, 184, 166, 0.15)");
        glowGrad.addColorStop(0.5, "rgba(59, 130, 246, 0.04)");
        glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else if (state === "connecting") {
        // Connecting: slow breathing gold aura
        const pulse = 0.5 + 0.5 * Math.sin(phase * 1.5);
        glowGrad.addColorStop(0, `rgba(234, 179, 8, ${0.08 * pulse})`);
        glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else {
        // Disconnected or idle: slate aura
        glowGrad.addColorStop(0, "rgba(71, 85, 105, 0.04)");
        glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      }
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, w, h);

      // Draw 3 layers of circular organic wave rings
      const drawRing = (
        radiusOffset: number,
        waveCount: number,
        ampScale: number,
        color: string,
        lineWidth: number,
        opacity: number,
        phaseShift: number
      ) => {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.shadowBlur = state !== "disconnected" ? 15 : 0;
        ctx.shadowColor = color;
        ctx.globalAlpha = opacity;

        const points: { x: number; y: number }[] = [];
        const totalSteps = 120;

        for (let i = 0; i < totalSteps; i++) {
          const angle = (i / totalSteps) * Math.PI * 2;
          
          // Generate wave amplitude based on state and RMS volume
          let waveAmp = 0;
          if (state === "speaking" || state === "listening") {
            // Dynamic wave amplitude driven by actual voice
            waveAmp = Math.sin(angle * waveCount + phase + phaseShift) * (20 + rms * ampScale);
          } else if (state === "connecting") {
            // Idle organic morphing
            waveAmp = Math.sin(angle * waveCount + phase) * 8;
          } else {
            // Standard static ring morph
            waveAmp = Math.sin(angle * waveCount + phase * 0.4) * 2;
          }

          const r = maxRadius + radiusOffset + waveAmp;
          const x = centerX + Math.cos(angle) * r;
          const y = centerY + Math.sin(angle) * r;
          points.push({ x, y });
        }

        // Render closed smooth curve
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 0; i < points.length; i++) {
          const next = points[(i + 1) % points.length];
          const xc = (points[i].x + next.x) / 2;
          const yc = (points[i].y + next.y) / 2;
          ctx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
        }
        ctx.closePath();
        ctx.stroke();
      };

      // Set blend mode: screen for dark luminous glow, source-over for light glass & high-contrast
      ctx.globalCompositeOperation = theme === "deep-space" ? "screen" : "source-over";

      if (state === "speaking") {
        if (theme === "light-glass") {
          // Vibrant purple & magenta jewel tones against light glass
          drawRing(0, 6, 120, "#7c3aed", 2.6, 0.95, 0);
          drawRing(-12, 5, 80, "#db2777", 2.2, 0.85, Math.PI / 3);
          drawRing(12, 7, 150, "#4f46e5", 1.8, 0.7, -Math.PI / 4);
        } else if (theme === "high-contrast") {
          // High contrast bright magenta & yellow
          drawRing(0, 6, 120, "#f43f5e", 3.2, 1.0, 0);
          drawRing(-12, 5, 80, "#eab308", 2.8, 1.0, Math.PI / 3);
          drawRing(12, 7, 150, "#a855f7", 2.4, 0.9, -Math.PI / 4);
        } else {
          // Deep Space neon layers
          drawRing(0, 6, 120, "#c084fc", 2.5, 0.9, 0);
          drawRing(-12, 5, 80, "#ec4899", 2.0, 0.6, Math.PI / 3);
          drawRing(12, 7, 150, "#818cf8", 1.5, 0.4, -Math.PI / 4);
        }
      } else if (state === "listening") {
        if (theme === "light-glass") {
          // Emerald & deep azure jewel tones against light glass
          drawRing(0, 8, 160, "#0d9488", 2.6, 0.95, 0);
          drawRing(-10, 6, 100, "#0284c7", 2.2, 0.85, Math.PI / 2);
          drawRing(10, 10, 200, "#2563eb", 1.8, 0.7, -Math.PI / 3);
        } else if (theme === "high-contrast") {
          // High contrast electric cyan & lime
          drawRing(0, 8, 160, "#06b6d4", 3.2, 1.0, 0);
          drawRing(-10, 6, 100, "#22c55e", 2.8, 1.0, Math.PI / 2);
          drawRing(10, 10, 200, "#3b82f6", 2.4, 0.9, -Math.PI / 3);
        } else {
          // Deep Space electric teal layers
          drawRing(0, 8, 160, "#2dd4bf", 2.5, 0.9, 0);
          drawRing(-10, 6, 100, "#38bdf8", 2.0, 0.7, Math.PI / 2);
          drawRing(10, 10, 200, "#60a5fa", 1.5, 0.4, -Math.PI / 3);
        }
      } else if (state === "connecting") {
        if (theme === "light-glass") {
          drawRing(0, 4, 30, "#d97706", 2.2, 0.9, 0);
          drawRing(-8, 5, 20, "#b45309", 1.8, 0.7, Math.PI / 2);
        } else {
          drawRing(0, 4, 30, "#facc15", 2.0, 0.8, 0);
          drawRing(-8, 5, 20, "#fbbf24", 1.5, 0.5, Math.PI / 2);
        }
      } else {
        // Disconnected / Flat state
        ctx.shadowBlur = 0;
        ctx.globalCompositeOperation = "source-over";
        const ringColor = theme === "light-glass" ? "#94a3b8" : theme === "high-contrast" ? "#ffffff" : "#475569";
        drawRing(0, 3, 5, ringColor, 1.5, 0.6, 0);
      }

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1.0;
      ctx.shadowBlur = 0;

      // Draw standard sleek inner dot representing Ada's core
      ctx.beginPath();
      let coreColor = theme === "light-glass" ? "#64748b" : "#475569";
      let corePulse = 1.0;

      if (state === "speaking") {
        coreColor = theme === "light-glass" ? "#7c3aed" : theme === "high-contrast" ? "#f43f5e" : "#d8b4fe";
        corePulse = 1.0 + rms * 0.4;
      } else if (state === "listening") {
        coreColor = theme === "light-glass" ? "#0d9488" : theme === "high-contrast" ? "#06b6d4" : "#99f6e4";
        corePulse = 1.0 + rms * 0.6;
      } else if (state === "connecting") {
        coreColor = theme === "light-glass" ? "#d97706" : "#fef08a";
        corePulse = 1.0 + 0.1 * Math.sin(phase * 1.5);
      }

      ctx.fillStyle = coreColor;
      ctx.shadowColor = coreColor;
      ctx.shadowBlur = state !== "disconnected" ? (theme === "light-glass" ? 10 : 20) : 0;
      ctx.arc(centerX, centerY, 8 * corePulse, 0, Math.PI * 2);
      ctx.fill();

      // Reset styles
      ctx.shadowBlur = 0;

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      resizeObserver.disconnect();
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [state, analyser, theme]);

  return (
    <div className="relative w-full h-full flex items-center justify-center" id="ada-visualizer-container">
      <canvas ref={canvasRef} className="w-full h-full max-w-[400px] max-h-[400px]" id="ada-visualizer-canvas" />
    </div>
  );
}
