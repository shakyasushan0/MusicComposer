import os, json, shutil

# Path to your extracted TinySOL dataset
DATASET_PATH = r'C:\Users\i33260\Downloads\TinySOL\Keyboards\Accordion\ordinario'
OUTPUT_JSON = "public/accordion_map.json"
OUTPUT_DIR = "public/samples/accordion"

os.makedirs(OUTPUT_DIR, exist_ok=True)

note_map = {}

for f in os.listdir(DATASET_PATH):
    if not f.endswith(".wav"):
        continue

    parts = f.replace(".wav", "").split("-")
    if len(parts) < 5:
        continue

    note = parts[2]      # e.g. E1, G#2
    dynamic = parts[3]   # e.g. pp, mf, ff

    # --- Rename: replace # with 's' in filenames (e.g. F#3 -> Fs3) ---
    new_filename = f.replace("#", "s")
    src_path = os.path.join(DATASET_PATH, f)
    dst_path = os.path.join(OUTPUT_DIR, new_filename)

    # Copy with new name
    if not os.path.exists(dst_path):
        shutil.copy(src_path, dst_path)

    # Update note name in mapping as well
    note = note.replace("#", "s")

    # Add entry in dictionary
    if note not in note_map:
        note_map[note] = {}
    note_map[note][dynamic] = f"/samples/accordion/{new_filename}"

# Save JSON
with open(OUTPUT_JSON, "w") as f:
    json.dump(note_map, f, indent=2)

print(f"✅ Mapping saved → {OUTPUT_JSON}, found {len(note_map)} notes with dynamics.")
