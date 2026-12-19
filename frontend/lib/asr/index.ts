export {
  LISTENING_LABEL,
  speechRecognitionErrorUz,
  speechUnsupportedUz
} from "@/lib/asr/speech-errors";
export { initialRecognitionLang, nextRecognitionLang, pickTtsVoice } from "@/lib/asr/speech-locale";
export {
  getSpeechRecognitionCtor,
  speechRecognitionSupported,
  speechSynthesisSupported
} from "@/lib/asr/speech-support";
export { applyRecognizedText, speakableAnswerText } from "@/lib/asr/speech-text";
export type {
  SpeechRecognitionCtor,
  SpeechRecognitionLike,
  SpeechWindowLike,
  TtsVoiceLike
} from "@/lib/asr/speech-types";
