"""
Generates a natural neural studio voiceover synced to all 6 scenes using free edge-tts
and mixes it cleanly over the ambient/SFX bed (public/soundtrack.wav) into public/master-audio.wav.
"""
import asyncio
import json
import os
import subprocess
from pathlib import Path
import edge_tts

VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+6%"

# Each segment: (id, start_sec, max_duration_sec, narration_text) — tight, zero overlap between scenes
SEGMENTS = [
    ("vo1", 0.35, 3.85, "Meet Reddit Search — full-stack search over live Reddit."),
    ("vo2", 4.70, 3.95, "Thousands of threads every hour — buried in noise, zero signal."),
    ("vo3", 9.20, 5.45, "One clean pipeline: free ingestion into Spring Boot, Postgres, and Elasticsearch — ranked by B M 25."),
    ("vo4", 15.25, 6.80, "Instant dual autocomplete from our prefix Trie and Elasticsearch. Filter across subreddits — even zero-upvote posts stay ranked."),
    ("vo5", 22.65, 3.55, "Minutes to milliseconds. Thirty-two tests passing. Zero API cost."),
    ("vo6", 26.75, 2.95, "Reddit Search — live, ranked, and open source."),
]


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "json", str(path),
        ],
        text=True,
    )
    return float(json.loads(out)["format"]["duration"])


async def synth_all(tmp_dir: Path) -> list[tuple[str, float, float, Path]]:
    results = []
    for seg_id, start_sec, max_dur, text in SEGMENTS:
        raw_mp3 = tmp_dir / f"{seg_id}_raw.mp3"
        fit_wav = tmp_dir / f"{seg_id}.wav"
        communicate = edge_tts.Communicate(text, voice=VOICE, rate=RATE)
        await communicate.save(str(raw_mp3))

        # Trim leading/trailing silence cleanly
        trimmed = tmp_dir / f"{seg_id}_trim.wav"
        subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error", "-i", str(raw_mp3),
                "-af", "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,areverse",
                "-ar", "44100", "-ac", "2", str(trimmed),
            ],
            check=True,
        )

        dur = probe_duration(trimmed)
        if dur > max_dur:
            tempo = min(1.35, dur / max_dur)
            subprocess.run(
                [
                    "ffmpeg", "-y", "-v", "error", "-i", str(trimmed),
                    "-af", f"atempo={tempo:.4f}",
                    "-ar", "44100", "-ac", "2", str(fit_wav),
                ],
                check=True,
            )
            final_dur = probe_duration(fit_wav)
        else:
            fit_wav = trimmed
            final_dur = dur

        print(f"  {seg_id}: start={start_sec:.2f}s dur={final_dur:.2f}s (slot={max_dur:.2f}s)")
        results.append((seg_id, start_sec, final_dur, fit_wav))
    return results


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    tmp_dir = root / "out" / "vo_tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    bed_path = root / "public" / "soundtrack.wav"
    out_path = root / "public" / "master-audio.wav"

    print(f"Synthesizing neural voiceover with {VOICE}...")
    clips = asyncio.run(synth_all(tmp_dir))

    # Mix ducked ambient/SFX bed (volume 0.34) + delayed voiceover segments (volume 1.15)
    cmd = ["ffmpeg", "-y", "-v", "error", "-i", str(bed_path)]
    filter_parts = ["[0:a]volume=0.34[bed]"]
    mix_inputs = ["[bed]"]

    for idx, (_seg_id, start_sec, _dur, clip_path) in enumerate(clips, start=1):
        cmd.extend(["-i", str(clip_path)])
        delay_ms = int(round(start_sec * 1000))
        label = f"v{idx}"
        filter_parts.append(f"[{idx}:a]adelay={delay_ms}|{delay_ms},volume=1.18[{label}]")
        mix_inputs.append(f"[{label}]")

    filter_parts.append(
        "".join(mix_inputs)
        + f"amix=inputs={len(mix_inputs)}:duration=first:normalize=0,"
        + "alimiter=limit=0.95[out]"
    )

    cmd.extend([
        "-filter_complex", ";".join(filter_parts),
        "-map", "[out]",
        "-t", "30.0",
        "-ar", "44100", "-ac", "2",
        str(out_path),
    ])
    subprocess.run(cmd, check=True)
    print(f"Master mixed audio saved -> {out_path} ({out_path.stat().st_size / 1024 / 1024:.2f} MB)")


if __name__ == "__main__":
    main()
