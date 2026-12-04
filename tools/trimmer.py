import os
import subprocess
from pathlib import Path

SOURCE_DIR = Path("./")
TARGET_DIR = Path("./s")
TARGET_DIR.mkdir(parents=True, exist_ok=True)

def get_duration(file_path):
    """Gets the duration of the video file using ffprobe."""
    cmd = [
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(file_path)
    ]
    result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    return float(result.stdout.strip()) if result.stdout else 0

def process_webm_files():
    webm_files = list(SOURCE_DIR.rglob("*.mp4"))
    
    if not webm_files:
        print("No .mp4 files found.")
        return
        
    for file_path in webm_files:
        # if "con_other_2" in file_path.name:
            try:
                total_duration = get_duration(file_path)
                
                # Check if file is long enough (8.8s start + 1s end = 9.8s minimum required)
                if total_duration <= 9.8:
                    print(f"Skipped {file_path.name}: duration ({total_duration}s) is too short.")
                    continue
                
                output_path = TARGET_DIR / f"{file_path.stem}.webm"
                
                # Calculate the exact remaining duration to keep
                duration_to_keep = total_duration - 8.8 - 1
                
                print(f"Trimming ({total_duration}s -> {duration_to_keep:.2f}s) and encoding to VP9: {file_path.name}")
                
                cmd = [
                    "ffmpeg", "-y",
                    "-ss", "8.8",          # Trim 8.8s from the start
                    "-i", str(file_path),
                    "-t", f"{duration_to_keep:.3f}", # Keeps remaining duration minus 1s from the end
                    "-map", "0:1",
                    "-map", "0:0",
                    "-c:v", "libvpx-vp9",
                    "-crf", "32",
                    "-b:v", "0",
                    "-deadline", "good",
                    "-c:a", "libopus",
                    "-b:a", "64k",
                    "-ar", "48000",
                    str(output_path)
                ]
                
                subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
                print(f"-> Saved: {output_path}")
                
            except Exception as e:
                print(f"-> Error processing {file_path.name}: {e}")

if __name__ == "__main__":
    process_webm_files()
