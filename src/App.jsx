import React, { useState, useEffect, useRef } from "react";
import {
  Renderer,
  Stave,
  StaveNote,
  Voice,
  Formatter,
  Annotation,
  StaveConnector,
} from "vexflow";

export default function App() {
  const [mapping, setMapping] = useState({});
  const [audioCtx, setAudioCtx] = useState(null);
  const [sequence, setSequence] = useState([]);
  const [selectedDynamic, setSelectedDynamic] = useState("mf");
  const [selectedDuration, setSelectedDuration] = useState("q");
  const [selectedRest, setSelectedRest] = useState("none");
  const [activeNote, setActiveNote] = useState(null);
  const staffRef = useRef(null);

  useEffect(() => {
    fetch("/accordion_map.json")
      .then((res) => res.json())
      .then((data) => setMapping(data));

    setAudioCtx(new (window.AudioContext || window.webkitAudioContext)());
  }, []);

  // === Draw staff ===
  useEffect(() => {
    if (!staffRef.current) return;
    const div = staffRef.current;
    div.innerHTML = "";

    const renderer = new Renderer(div, Renderer.Backends.SVG);
    renderer.resize(1000, 320);
    const context = renderer.getContext();

    const treble = new Stave(40, 40, 900);
    treble.addClef("treble");
    const bass = new Stave(40, 160, 900);
    bass.addClef("bass");

    treble.setContext(context).draw();
    bass.setContext(context).draw();

    // === Grand staff brace + lines ===
    new StaveConnector(treble, bass).setType("brace").setContext(context).draw();
    new StaveConnector(treble, bass).setType("singleLeft").setContext(context).draw();
    new StaveConnector(treble, bass).setType("singleRight").setContext(context).draw();

    if (sequence.length === 0) return;

    const trebleNotes = [];
    const bassNotes = [];

    sequence.forEach(({ note, dynamic, duration, isRest }) => {
      const key = note.replace(/(\d)/, "/$1").toLowerCase(); // C4 → c/4
      let sn;

      if (isRest) {
        sn = new StaveNote({
          clef: "treble",
          keys: ["b/4"],
          duration: duration + "r",
        });
        trebleNotes.push(sn);
      } else {
        const octave = parseInt(note.replace(/[^0-9]/g, ""));
        sn = new StaveNote({
          clef: octave < 4 ? "bass" : "treble",
          keys: [key],
          duration,
        });

        const ann = new Annotation(dynamic)
          .setFont("Arial", 12, "bold")
          .setVerticalJustification(Annotation.VerticalJustify.BOTTOM);
        sn.addModifier(ann, 0);

        if (octave < 4) {
          bassNotes.push(sn);
        } else {
          trebleNotes.push(sn);
        }
      }
    });

    const voices = [];

    if (trebleNotes.length > 0) {
      const v = new Voice({ time: { num_beats: trebleNotes.length, beat_value: 4 } });
      v.setStrict(false).addTickables(trebleNotes);
      voices.push(v);
    }

    if (bassNotes.length > 0) {
      const v = new Voice({ time: { num_beats: bassNotes.length, beat_value: 4 } });
      v.setStrict(false).addTickables(bassNotes);
      voices.push(v);
    }

    if (voices.length > 0) {
      new Formatter().joinVoices(voices).format(voices, 800);
      if (trebleNotes.length > 0) voices[0].draw(context, treble);
      if (bassNotes.length > 0) voices[voices.length - 1].draw(context, bass);
    }
  }, [sequence]);

  const playNote = async (note, dynamic, beats, isRest) => {
    const mappedNote = note.replace("#", "s"); // 🔑 fix for sharps
    if (isRest || !mapping[mappedNote] || !mapping[mappedNote][dynamic] || !audioCtx) return;
    try {
      const response = await fetch(mapping[mappedNote][dynamic]);
      const arrayBuffer = await response.arrayBuffer();
      if (arrayBuffer.byteLength < 1000) return;
      const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
      const source = audioCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioCtx.destination);
      source.start();
      source.stop(audioCtx.currentTime + 0.6 * beats);
    } catch (err) {
      console.error("Audio error:", err);
    }
  };

  const durationBeats = { w: 4, h: 2, q: 1, "8": 0.5 };

  const playSequence = () => {
    let time = 0;
    sequence.forEach(({ note, dynamic, duration, isRest }) => {
      const beats = durationBeats[duration.replace("r", "")] || 1;
      setTimeout(() => playNote(note, dynamic, beats, isRest), time);
      time += 600 * beats;
    });
  };

  const addNote = (note) => {
    setActiveNote(note);
    setTimeout(() => setActiveNote(null), 200);

    if (selectedRest !== "none") {
      setSequence((prev) => [
        ...prev,
        { note: "C4", dynamic: selectedDynamic, duration: selectedRest, isRest: true },
      ]);
    } else {
      setSequence((prev) => [
        ...prev,
        { note, dynamic: selectedDynamic, duration: selectedDuration, isRest: false },
      ]);
      playNote(note, selectedDynamic, durationBeats[selectedDuration], false);
    }
  };

  const clearStaff = () => setSequence([]);

  // === Save composition as JSON ===
  const saveAsJSON = () => {
    const blob = new Blob([JSON.stringify(sequence, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "composition.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  // === Load composition from JSON ===
  const loadFromJSON = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const loadedSeq = JSON.parse(ev.target.result);
        setSequence(loadedSeq);
      } catch (err) {
        alert("Invalid JSON file");
      }
    };
    reader.readAsText(file);
  };

  // === Save composition as WAV ===
  const saveAsWav = async () => {
    if (!mapping || sequence.length === 0) return;

    const totalBeats = sequence.reduce((sum, { duration }) => {
      const beats = durationBeats[duration.replace("r", "")] || 1;
      return sum + beats;
    }, 0);
    const totalTime = totalBeats * 0.6;

    const offlineCtx = new OfflineAudioContext(1, 44100 * (totalTime + 1), 44100);
    let currentTime = 0;

    for (const { note, dynamic, duration, isRest } of sequence) {
      if (!isRest) {
        const mappedNote = note.replace("#", "s");
        if (!mapping[mappedNote] || !mapping[mappedNote][dynamic]) continue;

        const response = await fetch(mapping[mappedNote][dynamic]);
        const arrayBuffer = await response.arrayBuffer();
        const audioBuffer = await offlineCtx.decodeAudioData(arrayBuffer);

        const source = offlineCtx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(offlineCtx.destination);

        const beats = durationBeats[duration.replace("r", "")] || 1;
        const playTime = currentTime;
        const stopTime = playTime + 0.6 * beats;

        source.start(playTime);
        source.stop(stopTime);
      }
      currentTime += 0.6 * (durationBeats[duration.replace("r", "")] || 1);
    }

    const renderedBuffer = await offlineCtx.startRendering();
    const wavBuffer = audioBufferToWav(renderedBuffer);
    const blob = new Blob([wavBuffer], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "composition.wav";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Helper: Convert AudioBuffer → WAV
  function audioBufferToWav(buffer) {
    const numOfChan = buffer.numberOfChannels;
    const length = buffer.length * numOfChan * 2 + 44;
    const bufferArray = new ArrayBuffer(length);
    const view = new DataView(bufferArray);

    let pos = 0;
    function setUint16(data) { view.setUint16(pos, data, true); pos += 2; }
    function setUint32(data) { view.setUint32(pos, data, true); pos += 4; }

    setUint32(0x46464952); // "RIFF"
    setUint32(length - 8);
    setUint32(0x45564157); // "WAVE"

    setUint32(0x20746d66); // "fmt "
    setUint32(16);
    setUint16(1);
    setUint16(numOfChan);
    setUint32(buffer.sampleRate);
    setUint32(buffer.sampleRate * 2 * numOfChan);
    setUint16(numOfChan * 2);
    setUint16(16);

    setUint32(0x61746164); // "data"
    setUint32(length - pos - 4);

    const channels = [];
    for (let i = 0; i < numOfChan; i++) channels.push(buffer.getChannelData(i));

    let index = 0;
    while (pos < length) {
      for (let i = 0; i < numOfChan; i++) {
        const sample = Math.max(-1, Math.min(1, channels[i][index]));
        view.setInt16(pos, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
        pos += 2;
      }
      index++;
    }

    return bufferArray;
  }

  // === Piano notes C2–B6 ===
  const pianoNotes = [];
  for (let octave = 2; octave <= 6; octave++) {
    ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"].forEach(n => {
      pianoNotes.push(`${n}${octave}`);
    });
  }

  const octaveGroups = [];
  for (let i = 0; i < pianoNotes.length; i += 12) {
    octaveGroups.push(pianoNotes.slice(i, i + 12));
  }

  const blackKeyOffsets = { "C#": 32, "D#": 80, "F#": 176, "G#": 224, "A#": 272 };

  // === Utility button classes for cleaner UI ===
  const btnBase = "px-6 py-2 rounded-xl shadow-md font-medium transition duration-200";
  const btn = {
    primary: `${btnBase} bg-green-600 text-white hover:bg-green-700`,
    danger: `${btnBase} bg-red-600 text-white hover:bg-red-700`,
    blue: `${btnBase} bg-blue-600 text-white hover:bg-blue-700`,
    purple: `${btnBase} bg-purple-600 text-white hover:bg-purple-700`,
    yellow: `${btnBase} bg-yellow-500 text-white hover:bg-yellow-600 cursor-pointer`
  };

  return (
    <div className="min-h-screen font-sans bg-gradient-to-r from-indigo-100 via-white to-pink-100 flex flex-col items-center py-8">
      <h1 className="text-4xl font-extrabold mb-10 text-slate-800 tracking-wide drop-shadow">
        🎼 Music Composer
      </h1>

      {/* Controls */}
      <div className="w-full max-w-5xl bg-white shadow-lg rounded-2xl p-6 mb-8">
        <div className="flex justify-center flex-wrap gap-6">
          <div className="flex items-center">
            <label className="mr-2 font-semibold text-slate-700">Dynamics:</label>
            <select
              value={selectedDynamic}
              onChange={(e) => setSelectedDynamic(e.target.value)}
              className="border rounded-lg px-3 py-2 shadow-sm focus:ring-2 focus:ring-indigo-400"
            >
              <option value="pp">pp (soft)</option>
              <option value="mf">mf (medium)</option>
              <option value="ff">ff (loud)</option>
            </select>
          </div>

          <div className="flex items-center">
            <label className="mr-2 font-semibold text-slate-700">Duration:</label>
            <select
              value={selectedDuration}
              onChange={(e) => setSelectedDuration(e.target.value)}
              className="border rounded-lg px-3 py-2 shadow-sm focus:ring-2 focus:ring-indigo-400"
              disabled={selectedRest !== "none"}
            >
              <option value="w">Whole</option>
              <option value="h">Half</option>
              <option value="q">Quarter</option>
              <option value="8">Eighth</option>
            </select>
          </div>

          <div className="flex items-center">
            <label className="mr-2 font-semibold text-slate-700">Rest:</label>
            <select
              value={selectedRest}
              onChange={(e) => setSelectedRest(e.target.value)}
              className="border rounded-lg px-3 py-2 shadow-sm focus:ring-2 focus:ring-indigo-400"
            >
              <option value="none">None</option>
              <option value="w">Whole Rest</option>
              <option value="h">Half Rest</option>
              <option value="q">Quarter Rest</option>
              <option value="8">Eighth Rest</option>
            </select>
          </div>
        </div>
      </div>

      {/* Staff */}
      <div className="bg-white border-4 border-slate-300 rounded-2xl shadow-xl p-6 mb-10 w-[1050px] overflow-hidden">
        <div ref={staffRef} />
      </div>

      {/* Play, Clear, Save & Load */}
      <div className="flex flex-wrap justify-center gap-4 mb-8">
        <button onClick={playSequence} className={btn.primary}>▶ Play</button>
        <button onClick={clearStaff} className={btn.danger}>🗑 Clear</button>
        <button onClick={saveAsJSON} className={btn.blue}>💾 Save JSON</button>
        <button onClick={saveAsWav} className={btn.purple}>🎶 Export WAV</button>
        <label className={btn.yellow}>
          📂 Load JSON
          <input
            type="file"
            accept="application/json"
            onChange={loadFromJSON}
            className="hidden"
          />
        </label>
      </div>

      {/* Keyboard */}
      <div className="flex justify-center w-full">
        <div className="flex overflow-x-auto w-full max-w-6xl border rounded-xl bg-slate-50 p-3 shadow-inner">
          {octaveGroups.map((octave, idx) => (
            <div key={idx} className="flex flex-col items-center mx-1">
              <span className="mb-1 font-semibold text-xs text-gray-600">
                Oct {idx + 2}
              </span>
              <div className="relative flex">
                {octave.map((note) => {
                  const isSharp = note.includes("#");
                  const isActive = activeNote === note;
                  const base = note.replace(/[0-9]/g, "");
                  return (
                    <button
                      key={note}
                      onClick={() => addNote(note)}
                      className={`${
                        isSharp
                          ? `absolute w-8 h-20 bg-black text-white -ml-4 z-20 rounded-b hover:bg-gray-800 ${
                              isActive ? "bg-blue-600" : ""
                            }`
                          : `relative w-12 h-32 bg-white border border-gray-700 rounded-b ${
                              isActive ? "bg-blue-300" : "hover:bg-gray-200"
                            }`
                      } flex items-end justify-center text-[10px]`}
                      style={isSharp ? { left: `${blackKeyOffsets[base]}px` } : {}}
                    >
                      {note}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
