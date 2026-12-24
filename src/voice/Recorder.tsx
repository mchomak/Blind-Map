import { useEffect, useRef, useState } from "react";
export function AudioPreview({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url ? (
    <audio controls src={url}>
      Воспроизведение недоступно.
    </audio>
  ) : null;
}
export function Recorder({
  blob,
  onChange,
}: {
  blob: Blob | null;
  onChange: (blob: Blob | null) => void;
}) {
  const [status, setStatus] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const generation = useRef(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const cancel = () => {
    generation.current++;
    clearTimeout(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    recorder.current = null;
  };
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        cancel();
        setBusy(false);
        setRecording(false);
        setStatus("Запись отменена.");
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      cancel();
    };
  }, []);
  useEffect(() => {
    if (!blob) {
      setUrl("");
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  const start = async () => {
    if (busy) return;
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setStatus("Запись недоступна в этом браузере.");
      return;
    }
    setBusy(true);
    const id = ++generation.current;
    setStatus("Ожидание разрешения на микрофон…");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (id !== generation.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      const rec = new MediaRecorder(media);
      recorder.current = rec;
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = () => {
        media.getTracks().forEach((t) => t.stop());
        if (id !== generation.current) return;
        stream.current = null;
        recorder.current = null;
        const result = new Blob(chunks, { type: rec.mimeType });
        if (result.size) {
          onChange(result);
          setStatus("Запись готова к прослушиванию.");
        } else setStatus("Запись пуста. Попробуйте ещё раз.");
        setBusy(false);
        setRecording(false);
      };
      rec.onerror = () => {
        cancel();
        setBusy(false);
        setRecording(false);
        setStatus("Не удалось записать аудио.");
      };
      onChange(null);
      rec.start();
      setRecording(true);
      setStatus("Идёт запись, максимум 30 секунд.");
      timer.current = setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 30000);
    } catch {
      if (id === generation.current) {
        cancel();
        setBusy(false);
        setRecording(false);
        setStatus("Не удалось получить доступ к микрофону.");
      }
    }
  };
  return (
    <details
      onToggle={(e) => {
        if (!e.currentTarget.open && busy) {
          cancel();
          setBusy(false);
          setRecording(false);
          setStatus("Запись отменена.");
        }
      }}
    >
      <summary>Аудиозаметка</summary>
      <p>
        Запись остаётся только в памяти вкладки и не отправляется. Проверьте её
        перед сохранением сообщения.
      </p>
      {!recording && (
        <button
          disabled={busy}
          className="button button--secondary"
          onClick={start}
        >
          Начать запись
        </button>
      )}
      {recording && (
        <button
          className="button button--secondary"
          onClick={() => {
            clearTimeout(timer.current);
            if (recorder.current?.state === "recording")
              recorder.current.stop();
            setRecording(false);
          }}
        >
          Остановить запись
        </button>
      )}
      {url && (
        <>
          <audio controls src={url}>
            Воспроизведение недоступно.
          </audio>
          <button
            className="button button--quiet"
            onClick={() => {
              onChange(null);
              setStatus("Запись удалена.");
            }}
          >
            Удалить запись
          </button>
        </>
      )}
      <p role="status">{status}</p>
    </details>
  );
}
