import io
import struct
import wave

try:
    from gtts import gTTS
except ImportError:
    gTTS = None


def _silent_wav_bytes(duration_s: float = 5.0, sample_rate: int = 22050) -> bytes:
    n_samples = int(duration_s * sample_rate)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(struct.pack("<%dh" % n_samples, *([0] * n_samples)))
    return buf.getvalue()


class MockTTS:
    name = "mock"

    def synthesize(self, text: str, out_path: str) -> str:
        duration = max(3.0, min(30.0, len(text.split()) / 2.5))
        with open(out_path, "wb") as f:
            f.write(_silent_wav_bytes(duration))
        return out_path


class GTTSProvider:
    name = "gtts"

    def synthesize(self, text: str, out_path: str) -> str:
        try:
            tts = gTTS(text)
            tts.save(out_path)
            return out_path
        except Exception:
            return MockTTS().synthesize(text, out_path)


def get_tts_provider():
    if gTTS is not None:
        return GTTSProvider()
    return MockTTS()


tts_provider = get_tts_provider()
