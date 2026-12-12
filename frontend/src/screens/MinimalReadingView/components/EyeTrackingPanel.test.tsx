import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { THEMES } from '../../../context/DisplaySettingsProvider';
import type { EyeTrackingApi } from '../useEyeTracking';
import { EyeTrackingPanel, EyeTrackingOverlay } from './EyeTrackingPanel';

function eyeApi(): EyeTrackingApi {
  return { phase: 'tracking', stream: {} as MediaStream, faceDetected: true, message: 'Đang theo dõi vùng đọc.',
    target: null, targets: [], targetIndex: 0, targetCount: 0, capturingPoint: false,
    quality: { trialCount: 5, determinedCount: 4, correctCount: 4,
      wrongCount: 0, sampleCount: 50, usableCount: 45, accuracy: 1, coverage: 0.8, usableSampleRatio: 0.9,
      meanLatencyMs: 600, meanProcessingMs: 10, jitterCssPx: 5, passed: true },
    activeRegionId: 'r1', activeSegmentId: null, activeSegmentNumber: null,
    pointSegmentNumber: null, pointRegionNumber: null, regions: [{ regionId: 'r1', layoutVersion: 'v1', segmentIds: ['p'],
      parts: [{ left: 100, top: 100, right: 500, bottom: 300 }] }], overlay: false,
    config: { minWidthCssPx: 100, minHeightCssPx: 100, uncertaintyXCssPx: 10, uncertaintyYCssPx: 10, maxGapCssPx: 24 },
    delegate: 'GPU', calibrationBytes: 0, trainingMs: 0, calibrated: true, showGaze: true,
    gazeRef: { current: null }, filteredGazeRef: { current: null }, faceRef: { current: null },
    start: vi.fn(), stop: vi.fn(), calibrate: vi.fn(), validate: vi.fn(), confirmTarget: vi.fn(),
    toggleOverlay: vi.fn(), toggleGaze: vi.fn() };
}

const calibrationTargets = Array.from({ length: 17 }, (_, index) => ({
  x: 100 + (index % 5) * 200, y: 100 + Math.floor(index / 5) * 150,
}));

beforeEach(() => {
  window.history.replaceState({}, '', '/?eyeDebug=1');
  // jsdom has no native <dialog> modal behavior; the component only needs open/close bookkeeping.
  // The stub stays installed so React cleanup can still call close() after each test.
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true,
    value(this: HTMLDialogElement) { this.setAttribute('open', ''); } });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true,
    value(this: HTMLDialogElement) { this.removeAttribute('open'); } });
});

describe('camera controls after 17-point calibration', () => {
  it.each([false, true])('does not show a floating status/control bar (debug=%s)', (debug) => {
    window.history.replaceState({}, '', debug ? '/?eyeDebug=1' : '/');
    const eye = { ...eyeApi(), phase: 'gaze-preview' as const, quality: null };
    render(<EyeTrackingOverlay eye={eye} onPrepare={vi.fn()} />);
    expect(document.querySelector('[data-eye-status]')).toBeNull();
    expect(screen.queryByText(/Camera:/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kiểm tra vùng đọc' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tắt camera' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hiệu chuẩn lại' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('keeps recalibration in the support panel without any region-validation action', () => {
    window.history.replaceState({}, '', '/');
    const eye = eyeApi();
    const events: string[] = [];
    eye.calibrate = vi.fn(async () => { events.push('calibrate'); });
    render(<EyeTrackingPanel eye={eye} theme={THEMES.white} onPrepare={() => events.push('close')} history={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hiệu chuẩn lại' }));
    expect(events).toEqual(['close', 'calibrate']);
    expect(screen.queryByRole('button', { name: 'Kiểm tra vùng đọc' })).not.toBeInTheDocument();
    expect(screen.queryByText('Đạt ngưỡng thử nghiệm.')).not.toBeInTheDocument();
    expect(eye.validate).not.toHaveBeenCalled();
  });
});

describe('Chế độ tập trung switch', () => {
  it('starts the camera when off and stops it when on', () => {
    const off = { ...eyeApi(), phase: 'idle' as const, stream: null, calibrated: false, quality: null };
    const { unmount } = render(<EyeTrackingPanel eye={off} theme={THEMES.white} onPrepare={vi.fn()} history={[]} />);
    const mode = screen.getByRole('switch', { name: 'Chế độ tập trung' });
    expect(mode).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(mode);
    expect(off.start).toHaveBeenCalledOnce();
    expect(off.stop).not.toHaveBeenCalled();
    unmount();
    const on = eyeApi();
    render(<EyeTrackingPanel eye={on} theme={THEMES.white} onPrepare={vi.fn()} history={[]} />);
    expect(screen.getByRole('switch', { name: 'Chế độ tập trung' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('switch', { name: 'Chế độ tập trung' }));
    expect(on.stop).toHaveBeenCalledOnce();
  });
  it('offers recalibration and keeps the diagnostics only while the camera is on', () => {
    const eye = { ...eyeApi(), phase: 'gaze-preview' as const };
    render(<EyeTrackingPanel eye={eye} theme={THEMES.white} onPrepare={vi.fn()} history={[]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hiệu chuẩn lại' }));
    expect(eye.calibrate).toHaveBeenCalledOnce();
    expect(screen.getByText('Đạt ngưỡng thử nghiệm.')).toBeVisible();
  });
});

describe('centered camera card before calibration', () => {
  it('shows the preview, gates calibration on the face and turns the camera off', () => {
    const eye = { ...eyeApi(), phase: 'starting' as const, calibrated: false, quality: null,
      regions: [], faceDetected: false, activeRegionId: null };
    const onPrepare = vi.fn();
    const { rerender } = render(<EyeTrackingOverlay eye={eye} onPrepare={onPrepare} />);
    expect(screen.getByLabelText('Xem trước camera')).toBeVisible();
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('Chưa thấy khuôn mặt.');
    expect(screen.getByRole('button', { name: 'Hiệu chuẩn 17 điểm' })).toBeDisabled();
    rerender(<EyeTrackingOverlay eye={{ ...eye, faceDetected: true }} onPrepare={onPrepare} />);
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('Đã thấy khuôn mặt.');
    const calibrate = screen.getByRole('button', { name: 'Hiệu chuẩn 17 điểm' });
    expect(calibrate).toBeEnabled();
    fireEvent.click(calibrate);
    expect(onPrepare).toHaveBeenCalledOnce();
    expect(eye.calibrate).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Tắt camera' }));
    expect(eye.stop).toHaveBeenCalledOnce();
  });
  it('hides the setup card after calibration without adding floating controls', () => {
    const eye = { ...eyeApi(), phase: 'gaze-preview' as const, calibrated: true, quality: null };
    render(<EyeTrackingOverlay eye={eye} onPrepare={vi.fn()} />);
    expect(screen.queryByLabelText('Xem trước camera')).toBeNull();
    expect(document.querySelector('[data-eye-status]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Kiểm tra vùng đọc' })).not.toBeInTheDocument();
  });
});

describe('full-screen calibration layer', () => {
  it('shows all 17 dots, lights the current one and captures only on click', () => {
    const eye = { ...eyeApi(), phase: 'calibrating' as const, faceDetected: true, calibrated: false,
      stream: {} as MediaStream, target: calibrationTargets[0], targets: calibrationTargets,
      targetIndex: 1, targetCount: 17, capturingPoint: false, quality: null, regions: [], overlay: false };
    render(<EyeTrackingOverlay eye={eye} onPrepare={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: 'Hiệu chuẩn 17 điểm' });
    expect(dialog).toHaveAttribute('open');
    expect(screen.getByText('0 / 17 điểm đã lấy mẫu')).toBeVisible();
    expect(dialog).toHaveTextContent('Nhìn vào Điểm 1 rồi bấm vào chấm.');
    const active = screen.getByRole('button', { name: 'Điểm 1' });
    expect(active).toHaveFocus();
    expect(document.querySelectorAll('[data-calibration-point]')).toHaveLength(1);
    fireEvent.click(active);
    expect(eye.confirmTarget).toHaveBeenCalledOnce();
  });
  it('disables the active dot while capturing and warns when the face is missing', () => {
    const eye = { ...eyeApi(), phase: 'calibrating' as const, faceDetected: false, calibrated: false,
      stream: {} as MediaStream, target: calibrationTargets[2], targets: calibrationTargets,
      targetIndex: 3, targetCount: 17, capturingPoint: true, quality: null, regions: [], overlay: false };
    render(<EyeTrackingOverlay eye={eye} onPrepare={vi.fn()} />);
    expect(screen.getByText('2 / 17 điểm đã lấy mẫu')).toBeVisible();
    expect(screen.getByText('Đang lấy mẫu, hãy giữ ánh mắt tại chấm.')).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa thấy khuôn mặt.');
    expect(screen.getByRole('button', { name: 'Điểm 3' })).toBeDisabled();
  });
  it('never opens a separate region-validation dialog', () => {
    const eye = { ...eyeApi(), phase: 'validating' as const, target: calibrationTargets[0],
      targets: calibrationTargets.slice(0, 5), targetIndex: 2, targetCount: 5 };
    render(<EyeTrackingOverlay eye={eye} onPrepare={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(/mục tiêu đã đo/)).not.toBeInTheDocument();
  });
});
