import React, { useEffect, useRef, useState } from "react";
import { AppState, Platform, View } from "react-native";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
} from "expo-audio";
import * as FileSystem from "expo-file-system/legacy";
import { Button, Txt } from "../ui";

export function AudioMemo() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [uri, setUri] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [message, setMessage] = useState("");
  const current = useRef<string | null>(null);
  const active = useRef(false);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const player = useAudioPlayer(uri);
  const erase = async (value: string | null) => {
    if (!value) return;
    if (Platform.OS === "web") {
      if (value.startsWith("blob:")) URL.revokeObjectURL(value);
    } else await FileSystem.deleteAsync(value, { idempotent: true });
  };
  const finish = async (discard = false) => {
    if (!active.current) return;
    active.current = false;
    if (timer.current) clearTimeout(timer.current);
    try {
      await recorder.stop();
      const value = recorder.uri;
      if (discard) {
        await erase(value);
      } else if (value) {
        current.current = value;
        setUri(value);
        setMessage("Запись готова к прослушиванию.");
      }
    } catch {
      setMessage("Не удалось завершить запись.");
    }
    setRecording(false);
  };
  const latestPlayer = useRef(player);
  const latestFinish = useRef(finish);
  useEffect(() => { latestPlayer.current = player; latestFinish.current = finish; });
  useEffect(() => {
    const generationCounter = generation;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        generation.current++;
        void latestFinish.current(true);
        latestPlayer.current.pause();
      }
    });
    return () => {
      sub.remove();
      generationCounter.current++;
      if (timer.current) clearTimeout(timer.current);
      latestPlayer.current.pause();
      if (active.current) {
        active.current = false;
        void recorder
          .stop()
          .then(() => erase(recorder.uri))
          .catch(() => {});
      }
      void erase(current.current).catch(() => {});
    };
  }, [recorder]);
  const start = async () => {
    const id = ++generation.current;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (id !== generation.current) return;
      if (!permission.granted) {
        setMessage("Нет разрешения на микрофон.");
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      if (id !== generation.current) return;
      await erase(current.current);
      current.current = null;
      setUri(null);
      recorder.record();
      active.current = true;
      setRecording(true);
      setMessage("Идёт запись, максимум 30 секунд.");
      timer.current = setTimeout(() => void finish(), 30000);
    } catch {
      setMessage("Запись недоступна. Проверьте разрешение на микрофон.");
    }
  };
  return (
    <View style={{ gap: 10 }}>
      <Txt heading>Аудиозаметка</Txt>
      <Txt>
        Временная запись только на этом устройстве. Она не отправляется и
        удаляется при выходе из сообщения.
      </Txt>
      {!recording ? (
        <Button title="Начать запись" secondary onPress={() => void start()} />
      ) : (
        <Button title="Остановить запись" onPress={() => void finish()} />
      )}
      {uri && (
        <>
          <Button
            title="Прослушать запись"
            secondary
            onPress={() => {
              void player.seekTo(0).then(() => player.play());
            }}
          />
          <Button
            title="Остановить воспроизведение"
            secondary
            onPress={() => player.pause()}
          />
          <Button
            title="Удалить запись"
            secondary
            onPress={() => {
              player.pause();
              const value = current.current;
              current.current = null;
              setUri(null);
              void erase(value)
                .then(() => setMessage("Запись удалена."))
                .catch(() => setMessage("Не удалось удалить запись."));
            }}
          />
        </>
      )}
      <View accessibilityLiveRegion="polite">
        <Txt>{message}</Txt>
      </View>
    </View>
  );
}
