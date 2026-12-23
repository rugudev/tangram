import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';

/** Shows the rear camera and reports QR codes until `onCode` returns true. */
export function QrScanner({ onCode }: { onCode: (text: string) => boolean }) {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const handler = useRef(onCode);
  handler.current = onCode;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;

    async function run() {
      const [{ default: jsQR }, camera] = await Promise.all([
        import('jsqr'),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }),
      ]);
      stream = camera;
      if (stopped) { stop(); return; }
      const el = video.current!;
      el.srcObject = camera;
      await el.play();
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      const look = () => {
        if (stopped) return;
        const scale = Math.min(1, 640 / Math.max(el.videoWidth, el.videoHeight, 1));
        canvas.width = Math.round(el.videoWidth * scale);
        canvas.height = Math.round(el.videoHeight * scale);
        if (canvas.width && canvas.height) {
          context.drawImage(el, 0, 0, canvas.width, canvas.height);
          const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(data, width, height);
          if (code?.data && handler.current(code.data)) return;
        }
        timer = setTimeout(look, 150);
      };
      look();
    }
    const stop = () => stream?.getTracks().forEach(track => track.stop());

    run().catch(() => { stop(); if (!stopped) setFailed(true); });
    return () => { stopped = true; clearTimeout(timer); stop(); };
  }, []);

  if (failed) return <p role="alert">{t.sync.cameraError}</p>;
  return (
    <div className="sync-camera">
      <video ref={video} playsInline muted />
      <p>{t.sync.cameraHint}</p>
    </div>
  );
}
