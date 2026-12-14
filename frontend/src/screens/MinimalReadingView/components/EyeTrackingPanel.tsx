import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../../components/common';
import type { ThemePalette } from '../../../context/DisplaySettingsProvider';
import type { EyeTrackingApi } from '../useEyeTracking';
import { AssistSwitch } from './ReadingAssistPanel';
import { FocusModeCard } from './FocusModeCard';
import { GazeCursor } from './GazeCursor';
import { gazeFlags } from '../../../lib/gaze-flags';

interface EyeTrackingPanelProps {
  eye: EyeTrackingApi;
  theme: ThemePalette;
  onPrepare: () => void;
  history: Array<{ layoutVersion: string; eligibleMs: number;
    regions: Array<{ regionId: string; segmentIds: string[]; observedMs: number; revisitCount: number }> }>;
}

export function EyeTrackingPanel({ eye, theme, onPrepare, history }: EyeTrackingPanelProps) {
  const debug = gazeFlags().debug;
  const busy = eye.phase === 'calibrating';
  const cameraOn = eye.phase !== 'idle' && eye.phase !== 'error';
  const quality = eye.quality;
  const percentage = (value: number) => `${Math.round(value * 100)}%`;
  return (
    <section aria-label="Chế độ tập trung" className="space-y-3 border-t border-outline-variant pt-4 text-base leading-relaxed text-on-surface">
      <AssistSwitch
        icon="visibility"
        label="Chế độ tập trung"
        help="Ước tính vùng đang nhìn bằng camera. Ảnh được xử lý ngay trong trình duyệt, không gửi lên máy chủ."
        checked={cameraOn}
        onFlip={() => { if (cameraOn) eye.stop(); else void eye.start(); }}
        theme={theme}
      >
        <p className="pb-3 text-sm leading-relaxed text-on-surface-variant">
          Ước tính vùng đang nhìn bằng camera, xử lý ngay trong trình duyệt.
        </p>
      </AssistSwitch>
      <p role="status">{eye.message}</p>
      {eye.phase === 'starting' && !eye.stream && (
        <Button type="button" variant="secondary" onClick={eye.stop}>Hủy bật camera</Button>
      )}
      {eye.stream && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {eye.calibrated && <Button type="button" variant="secondary" disabled={busy} onClick={() => { onPrepare(); void eye.calibrate(); }}>Hiệu chuẩn lại</Button>}
            {debug && <Button type="button" variant="ghost" aria-pressed={eye.overlay} onClick={eye.toggleOverlay}>Hiện vùng để kiểm tra</Button>}
            {debug && eye.calibrated && <Button type="button" variant="ghost" aria-pressed={eye.showGaze} onClick={eye.toggleGaze}>{eye.showGaze ? 'Ẩn chấm mắt' : 'Hiện chấm mắt'}</Button>}
          </div>
          {debug && eye.calibrated && <GazeCursor gazeRef={eye.gazeRef} filteredGazeRef={eye.filteredGazeRef} showCursor={false} />}
          {debug && quality && (
            <div className="space-y-2">
              <p>{quality.passed ? 'Đạt ngưỡng thử nghiệm.' : 'Chưa đạt ngưỡng thử nghiệm.'}</p>
              {debug && <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                <dt>Đúng vùng</dt><dd>{quality.correctCount}/{quality.determinedCount} ({percentage(quality.accuracy)})</dd>
                <dt>Lượt xác định</dt><dd>{quality.determinedCount}/{quality.trialCount} ({percentage(quality.coverage)})</dd>
                <dt>Gán sai vùng</dt><dd>{quality.wrongCount}</dd>
                <dt>Mẫu dùng được</dt><dd>{quality.usableCount}/{quality.sampleCount} ({percentage(quality.usableSampleRatio)})</dd>
                <dt>Độ trễ xác nhận</dt><dd>{quality.meanLatencyMs === null ? 'Chưa đo được' : `${Math.round(quality.meanLatencyMs)} ms`}</dd>
                <dt>Dự đoán một mẫu</dt><dd>{quality.meanProcessingMs.toFixed(1)} ms</dd>
                <dt>Độ rung lớn nhất</dt><dd>{Math.round(quality.jitterCssPx)} CSS px</dd>
              </dl>}
            </div>
          )}
          {debug && eye.calibrationBytes > 0 && <p>Ảnh hiệu chuẩn tối đa đã giữ: {(eye.calibrationBytes / 1024 / 1024).toFixed(1)} MiB. {eye.trainingMs > 0 ? 'Đã giải phóng sau huấn luyện.' : 'Giải phóng khi huấn luyện xong hoặc hủy.'} Engine: {eye.delegate}. Huấn luyện: {Math.round(eye.trainingMs)} ms.</p>}
          {debug && eye.config && <p>Biên sai số thực nghiệm: ngang {eye.config.uncertaintyXCssPx}, dọc {eye.config.uncertaintyYCssPx} CSS px. Vùng tối thiểu: {eye.config.minWidthCssPx} × {eye.config.minHeightCssPx} CSS px.</p>}
        </div>
      )}
      {debug && history.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 focus-visible:outline focus-visible:outline-primary">Lịch sử vùng nhìn ({history.length} bố cục)</summary>
          <div className="space-y-4">
            {history.map((layout, index) => <div key={layout.layoutVersion}>
              <p className="font-emphasis">Bố cục {index + 1}: {(layout.eligibleMs / 1000).toFixed(1)} giây đủ điều kiện đo</p>
              <ul className="list-disc space-y-2 pl-5">
                {layout.regions.map((region, regionIndex) => <li key={region.regionId}>
                  Vùng {regionIndex + 1} ({region.segmentIds.length} đoạn): {(region.observedMs / 1000).toFixed(1)} giây, {region.revisitCount} lượt quay lại.
                </li>)}
              </ul>
            </div>)}
          </div>
        </details>
      )}
    </section>
  );
}

/** Native modal keeps keyboard focus inside while leaving the reading layout visible. */
export function EyeTrackingOverlay({ eye, onPrepare }: { eye: EyeTrackingApi; onPrepare: () => void }) {
  const debug = gazeFlags().debug;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const calibrating = eye.phase === 'calibrating';
  const activeRegionNumber = eye.regions.findIndex((region) => region.regionId === eye.activeRegionId) + 1;
  const activeSegmentNumber = eye.activeSegmentNumber ?? null;
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !calibrating) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [calibrating]);
  useEffect(() => {
    if (eye.phase !== 'calibrating') return;
    dialogRef.current?.querySelector<HTMLButtonElement>('[data-calibration-point]')?.focus({ preventScroll: true });
  }, [eye.phase, eye.targetIndex]);
  return createPortal(<>
    {eye.stream && !calibrating && !eye.calibrated && <FocusModeCard eye={eye} faceRef={eye.faceRef} onPrepare={onPrepare} />}
    {debug && eye.stream && !calibrating && (
      <div data-eye-overlay className="pointer-events-none fixed left-3 top-3 z-[70] min-w-[10rem] rounded-panel border-2 border-primary bg-surface px-3 py-2 text-on-surface shadow-lift">
        <p className="m-0 text-sm uppercase tracking-wide text-on-surface-variant">Eye tracking</p>
        <p className="m-0 font-strong text-base">
          {activeSegmentNumber ? `Đoạn: ${activeSegmentNumber}` : activeRegionNumber > 0 ? `Vùng: ${activeRegionNumber}` : 'Chưa xác định'}
        </p>
        <p className="m-0 text-sm text-on-surface-variant">
          Tại điểm nhìn: {eye.pointSegmentNumber ? `đoạn ${eye.pointSegmentNumber}` : eye.pointRegionNumber ? `vùng ${eye.pointRegionNumber}` : '—'}
        </p>
        <p className="m-0 text-sm text-on-surface-variant">{eye.phase}</p>
      </div>
    )}
    {calibrating && <dialog ref={dialogRef} data-eye-dialog aria-modal="true" aria-label="Hiệu chuẩn 17 điểm"
      onCancel={(event) => { event.preventDefault(); eye.stop(); }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-background p-0 text-on-surface backdrop:bg-transparent">
      {/* The 17 dots sit at 5–95% of the viewport; the instruction and status cards center
          at 20%/80% so they never overlap the grid on any screen size. */}
      <div className="absolute left-1/2 top-[20%] z-30 max-w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-panel border border-outline-variant bg-surface px-5 py-3 text-center shadow-card-subtle">
        <p className="text-base leading-relaxed text-on-surface">
          Nhìn vào <span className="font-strong">Điểm {eye.targetIndex}</span> rồi bấm vào chấm.
        </p>
      </div>
      {eye.targets.map((target, index) => {
        const active = index === eye.targetIndex - 1;
        const captured = index < eye.targetIndex - 1;
        const dotStyle = { left: target.x, top: target.y, transform: 'translate(-50%, -50%)' };
        if (active) {
          return <button key={index} type="button" data-calibration-point aria-label={`Điểm ${eye.targetIndex}`}
            disabled={eye.capturingPoint} onClick={eye.confirmTarget}
            className="absolute z-20 flex h-11 w-11 items-center justify-center rounded-full bg-primary ring-4 ring-primary/25 focus-visible:outline focus-visible:outline-primary"
            style={dotStyle}>
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-on-primary" />
          </button>;
        }
        return <div key={index} aria-hidden="true" style={dotStyle}
          className={`absolute rounded-full ${active
            ? 'z-20 flex h-11 w-11 items-center justify-center bg-primary ring-4 ring-primary/25'
            : captured ? 'z-10 h-6 w-6 border-2 border-primary-fixed-dim bg-primary-fixed'
              : 'z-10 h-6 w-6 border-2 border-outline bg-surface-container-low'}`}>
          {active && <span className="h-2.5 w-2.5 rounded-full bg-on-primary" />}
        </div>;
      })}
      <div className="absolute left-1/2 top-[80%] z-30 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-2 text-center">
        <p role="status" className="text-base leading-relaxed text-on-surface">
          {eye.targetIndex - 1} / {eye.targetCount} điểm đã lấy mẫu
        </p>
        {eye.capturingPoint && <p className="text-base leading-relaxed text-on-surface">Đang lấy mẫu, hãy giữ ánh mắt tại chấm.</p>}
        {!eye.faceDetected && <p role="alert" className="text-base leading-relaxed text-error">Chưa thấy khuôn mặt. Hãy nhìn thẳng vào camera rồi bấm lại.</p>}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button type="button" variant="secondary" onClick={eye.stop}>Hủy và tắt camera</Button>
          <span className="text-sm leading-relaxed text-on-surface-variant">hoặc nhấn ESC</span>
        </div>
      </div>
    </dialog>}
    {debug && eye.stream && !calibrating && eye.calibrated && <GazeCursor
      gazeRef={eye.gazeRef} filteredGazeRef={eye.filteredGazeRef} showCursor={eye.showGaze} showCoordinates={false}
    />}
    {debug && eye.overlay && !calibrating && eye.stream && <div data-eye-overlay aria-hidden="true" className="pointer-events-none fixed inset-0 z-[55] overflow-hidden">
      {eye.regions.flatMap((region, index) => region.parts.map((part, partIndex) => <div
        key={`${region.regionId}:${partIndex}`}
        className={`absolute border-2 ${eye.activeRegionId === region.regionId ? 'border-primary bg-primary/10' : 'border-outline'}`}
        style={{ left: part.left, top: part.top, width: part.right - part.left, height: part.bottom - part.top }}>
        {partIndex === 0 && <span className="bg-surface px-1 text-sm text-on-surface">Vùng {index + 1}</span>}
      </div>))}
    </div>}
  </>, document.body);
}
