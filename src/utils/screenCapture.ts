export class ScreenCaptureManager {
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private timer: NodeJS.Timeout | null = null;
  private onFrameCallback: ((base64Jpeg: string) => void) | null = null;
  private onStopCallback: (() => void) | null = null;

  public isCapturing(): boolean {
    return !!this.stream && this.stream.active;
  }

  public async start(
    onFrame: (base64Jpeg: string) => void,
    onStop?: () => void
  ): Promise<boolean> {
    if (this.isCapturing()) return true;

    try {
      this.stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 },
          frameRate: { ideal: 5, max: 15 }
        },
        audio: false
      });

      this.onFrameCallback = onFrame;
      this.onStopCallback = onStop || null;

      // Create hidden video element to decode stream frames
      this.videoEl = document.createElement("video");
      this.videoEl.srcObject = this.stream;
      this.videoEl.muted = true;
      this.videoEl.playsInline = true;
      await this.videoEl.play();

      this.canvas = document.createElement("canvas");

      // Handle user clicking native browser "Stop sharing" banner
      const videoTrack = this.stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          this.stop();
        };
      }

      // Sample frames at 1 FPS for Gemini Live
      this.timer = setInterval(() => {
        this.captureAndEmitFrame();
      }, 1000);

      // Emit first frame immediately
      setTimeout(() => this.captureAndEmitFrame(), 200);

      return true;
    } catch (err: any) {
      console.warn("[ScreenCapture] Permission denied or canceled:", err.message);
      this.stop();
      return false;
    }
  }

  private captureAndEmitFrame() {
    if (!this.videoEl || !this.canvas || !this.stream?.active || !this.onFrameCallback) return;

    const width = this.videoEl.videoWidth;
    const height = this.videoEl.videoHeight;
    if (width === 0 || height === 0) return;

    // Scale to max 1024 width to ensure fast transmission
    const scale = Math.min(1, 1024 / width);
    const targetW = Math.round(width * scale);
    const targetH = Math.round(height * scale);

    this.canvas.width = targetW;
    this.canvas.height = targetH;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(this.videoEl, 0, 0, targetW, targetH);
    const dataUrl = this.canvas.toDataURL("image/jpeg", 0.65);
    const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, "");

    this.onFrameCallback(base64);
  }

  /**
   * Captures a high-resolution snapshot on demand (for OCR / error reading)
   */
  public captureSnapshot(): string | null {
    if (!this.videoEl || !this.stream?.active) return null;
    const canvas = document.createElement("canvas");
    canvas.width = this.videoEl.videoWidth || 1280;
    canvas.height = this.videoEl.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(this.videoEl, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85).replace(/^data:image\/jpeg;base64,/, "");
  }

  public stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
      this.videoEl = null;
    }
    this.canvas = null;

    if (this.onStopCallback) {
      const cb = this.onStopCallback;
      this.onStopCallback = null;
      cb();
    }
  }
}
