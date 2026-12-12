import { useEffect, useRef, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../../components/common';
import type { EyeTrackingApi, FacePreviewData } from '../useEyeTracking';

/** Reads one theme token (space-separated RGB channels) as a canvas color. */
function tokenColor(name: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value ? `rgb(${value})` : '';
}

/**
 * Centered camera preview while Chế độ tập trung is on but not calibrated yet.
 * Draws the detected face box, the confidence label and red eye dots over the video,
 * with the calibration entry point right below the camera.
 */
export function FocusModeCard({ eye, faceRef, onPrepare }: { eye: EyeTrackingApi;
  faceRef: RefObject<FacePreviewData | null>; onPrepare: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (!eye.stream) return;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = eye.stream;
    videoRef.current = video;
    try { void Promise.resolve(video.play()).catch(() => undefined); } catch { /* test environments without media playback */ }
    return () => {
      video.srcObject = null;
      videoRef.current = null;
    };
  }, [eye.stream]);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = window.requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas || !video || !video.videoWidth || !video.videoHeight) return;
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      const context = canvas.getContext('2d');
      if (!context) return;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const face = faceRef.current;
      if (!face || !face.width || !face.height) return;
      const scaleX = canvas.width / face.width;
      const scaleY = canvas.height / face.height;
      const success = tokenColor('--c-success');
      const error = tokenColor('--c-error');
      const background = tokenColor('--c-background');
      const lineWidth = Math.max(2, canvas.width / 240);
      const box = face.detection.boundingBox;
      if (box && success) {
        context.strokeStyle = success;
        context.lineWidth = lineWidth;
        context.strokeRect(box.x * scaleX, box.y * scaleY, box.width * scaleX, box.height * scaleY);
        const fontSize = Math.max(14, canvas.width / 24);
        context.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
        const label = `Khuôn mặt ${Math.round(face.detection.confidence * 100)}%`;
        const padding = fontSize * 0.35;
        const tabWidth = context.measureText(label).width + padding * 2;
        const tabHeight = fontSize * 1.5;
        const tabY = Math.max(0, box.y * scaleY - tabHeight - lineWidth / 2);
        context.fillStyle = success;
        context.fillRect(box.x * scaleX, tabY, tabWidth, tabHeight);
        if (background) {
          context.fillStyle = background;
          context.fillText(label, box.x * scaleX + padding, tabY + tabHeight * 0.72);
        }
      }
      if (error) {
        for (const keypoint of face.detection.keypoints ?? []) {
          const isEye = keypoint.name === 'left_eye' || keypoint.name === 'right_eye';
          context.beginPath();
          context.arc(keypoint.x * scaleX, keypoint.y * scaleY,
            isEye ? Math.max(4, canvas.width / 80) : Math.max(2.5, canvas.width / 140), 0, Math.PI * 2);
          context.fillStyle = error;
          context.fill();
        }
      }
    };
    frame = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(frame);
  }, [faceRef]);
  const busy = eye.phase === 'calibrating' || eye.phase === 'validating';
  return createPortal(
    <div data-eye-status className="fixed left-1/2 top-1/2 z-[65] w-[min(24rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 space-y-3 rounded-panel border border-outline-variant bg-surface-container-lowest p-3 shadow-lift">
      <canvas ref={canvasRef} role="img" aria-label="Xem trước camera" className="w-full rounded-card bg-surface-container" />
      <p role="status" className="text-base leading-relaxed text-on-surface">
        {eye.faceDetected ? 'Đã thấy khuôn mặt. Bấm hiệu chuẩn khi bạn sẵn sàng.' : 'Chưa thấy khuôn mặt. Hãy nhìn thẳng vào camera.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!eye.faceDetected || busy} onClick={() => { onPrepare(); void eye.calibrate(); }}>Hiệu chuẩn 17 điểm</Button>
        <Button type="button" variant="secondary" onClick={eye.stop}>Tắt camera</Button>
      </div>
    </div>, document.body);
}
