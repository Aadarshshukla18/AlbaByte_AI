import * as Speech from "expo-speech";
import {
  AudioModule,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  AudioRecorder,
} from "expo-audio";
import { COREX_CONFIG } from "./config";

export type ActiveRecorder = AudioRecorder;

export function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " code block omitted. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function speakAssistantReply(params: {
  text: string;
  language: string;
  voice?: string | null;
  rate?: number;
  onDone?: () => void;
}) {
  const clean = stripMarkdownForSpeech(params.text);
  if (!clean) return;
  Speech.stop();
  Speech.speak(clean, {
    language: params.language || "en-IN",
    voice: params.voice || undefined,
    rate: params.rate ?? 1.0,
    onDone: params.onDone,
    onStopped: params.onDone,
    onError: params.onDone,
  });
}

export function stopSpeech() {
  Speech.stop();
}

export async function startAudioRecording(): Promise<AudioRecorder> {
  const perm = await requestRecordingPermissionsAsync();
  if (!perm.granted) {
    throw new Error("Microphone permission is required for voice input.");
  }
  await setAudioModeAsync({
    allowsRecording: true,
    playsInSilentMode: true,
  });
  const recorder = new AudioModule.AudioRecorder(RecordingPresets.HIGH_QUALITY);
  await recorder.prepareToRecordAsync();
  recorder.record();
  return recorder;
}

export async function cancelAudioRecording(
  recorder: AudioRecorder
): Promise<void> {
  try {
    await recorder.stop();
  } catch {}
  try {
    await setAudioModeAsync({ allowsRecording: false });
  } catch {}
}

export async function stopAndTranscribeAudio(
  recorder: AudioRecorder,
  token: string | null
): Promise<string> {
  await recorder.stop();
  await setAudioModeAsync({ allowsRecording: false });
  const uri = recorder.uri;
  if (!uri) {
    throw new Error("No audio recording URI was captured.");
  }

  const form = new FormData();
  form.append("audio", {
    uri,
    name: "voice-input.m4a",
    type: "audio/m4a",
  } as any);

  const resp = await fetch(`${COREX_CONFIG.apiBaseUrl}/api/corex/transcribe`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.error || `Transcription failed (${resp.status})`);
  }
  return String(data?.transcript || "").trim();
}
