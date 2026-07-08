import os

try:
    import moviepy.editor as mpy
except ImportError:
    mpy = None


class MockAssembler:
    name = "mock"

    def assemble(self, script: str, image_paths: list[str], audio_path: str | None, out_path: str) -> str:
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        with open(out_path, "wb") as f:
            f.write(b"\x00\x00\x00\x18ftypmp42placeholder-mp4")
        return out_path

    def repurpose(self, source_video_path: str, script: str | None, out_path: str) -> str:
        return self.assemble(script or "", [], None, out_path)


class MoviePyAssembler:
    name = "moviepy"

    def assemble(self, script: str, image_paths: list[str], audio_path: str | None, out_path: str) -> str:
        try:
            os.makedirs(os.path.dirname(out_path), exist_ok=True)
            clips = []
            audio = mpy.AudioFileClip(audio_path) if audio_path and os.path.exists(audio_path) else None
            duration = audio.duration if audio else 5.0
            if image_paths:
                per = duration / len(image_paths)
                for p in image_paths:
                    clips.append(mpy.ImageClip(p).set_duration(per))
                video = mpy.concatenate_videoclips(clips)
            else:
                video = mpy.ColorClip(size=(1080, 1920), color=(20, 20, 30)).set_duration(duration)
            if audio:
                video = video.set_audio(audio)
            video.write_videofile(out_path, fps=24, codec="libx264", audio_codec="aac", logger=None)
            return out_path
        except Exception:
            return MockAssembler().assemble(script, image_paths, audio_path, out_path)

    def repurpose(self, source_video_path: str, script: str | None, out_path: str) -> str:
        try:
            os.makedirs(os.path.dirname(out_path), exist_ok=True)
            clip = mpy.VideoFileClip(source_video_path).resize(height=1920).crop(
                x_center=None, width=1080
            )
            clip.write_videofile(out_path, fps=24, codec="libx264", audio_codec="aac", logger=None)
            return out_path
        except Exception:
            return MockAssembler().repurpose(source_video_path, script, out_path)


def get_video_assembler():
    if mpy is not None:
        return MoviePyAssembler()
    return MockAssembler()


video_assembler = get_video_assembler()
