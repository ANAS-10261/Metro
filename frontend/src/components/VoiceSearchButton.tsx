import { useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface VoiceSearchButtonProps {
  onTranscript: (text: string) => void;
}

/**
 * Web Speech API voice search with English / Marathi / Hindi picker.
 * Hidden completely when the browser does not support Web Speech API.
 */
export function VoiceSearchButton({ onTranscript }: VoiceSearchButtonProps) {
  const ctor = getSpeechCtor();
  const [voiceLang, setVoiceLang] = useState<"en-IN" | "mr-IN" | "hi-IN">(
    "en-IN"
  );
  const [listening, setListening] = useState(false);
  const recogRef = useRef<SpeechRecognitionInstance | null>(null);

  if (!ctor) return null;

  function toggleListening() {
    if (listening && recogRef.current) {
      recogRef.current.stop();
      setListening(false);
      return;
    }
    if (!ctor) return;
    try {
      const recog = new ctor();
      recog.lang = voiceLang;
      recog.interimResults = false;
      recog.maxAlternatives = 1;
      recog.onresult = (event) => {
        const text = event.results?.[0]?.[0]?.transcript?.trim();
        if (text) {
          onTranscript(text);
        }
      };
      recog.onerror = () => setListening(false);
      recog.onend = () => setListening(false);
      recogRef.current = recog;
      setListening(true);
      recog.start();
    } catch {
      setListening(false);
    }
  }

  return (
    <div className="inline-flex items-center gap-1">
      <label htmlFor="voice-lang-select" className="sr-only">
        Voice search language
      </label>
      <select
        id="voice-lang-select"
        value={voiceLang}
        onChange={(e) =>
          setVoiceLang(e.target.value as "en-IN" | "mr-IN" | "hi-IN")
        }
        aria-label="Voice language"
        className="tap-target rounded-xl border px-2 text-sm font-bold"
        style={{
          backgroundColor: "var(--color-bg-page)",
          borderColor: "var(--color-border-subtle)",
          color: "var(--color-text-primary)",
        }}
      >
        <option value="en-IN">EN</option>
        <option value="mr-IN">मराठी</option>
        <option value="hi-IN">हिंदी</option>
      </select>

      <button
        type="button"
        onClick={toggleListening}
        aria-pressed={listening}
        aria-label={listening ? "Stop voice search" : "Search by voice"}
        className="tap-target inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-bold"
        style={
          listening
            ? {
                backgroundColor: "var(--color-status-full-bg)",
                borderColor: "var(--color-status-full-marker)",
                color: "var(--color-status-full-text)",
              }
            : {
                backgroundColor: "var(--color-bg-page)",
                borderColor: "var(--color-border-card)",
                color: "var(--color-text-primary)",
              }
        }
      >
        {listening ? (
          <>
            <MicOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Stop</span>
          </>
        ) : (
          <>
            <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Voice</span>
          </>
        )}
      </button>
    </div>
  );
}
