# 8. Video

Video functions use [FFmpeg](https://ffmpeg.org), which you install separately. On a Mac with Homebrew:

```bash
brew install ffmpeg
```

Put the video in the program's folder and run with `--video`:

```bash
saralscript --video edit.saral
```

```saralscript
# 10 seconds, starting at second 5
video_cut("input.mp4", "clip.mp4", 5, 10)
# 640 pixels wide, height follows
video_resize("clip.mp4", "small.mp4", 640)
# sound only
video_audio("clip.mp4", "sound.mp3")
```

- Input: mp4, mov, m4a, mkv, webm, mp3, wav
- Video output: mp4, mov, mkv, webm
- Audio output: mp3, wav, m4a
- The output file is replaced if it already exists.

Next: [Security](09-security.md)
