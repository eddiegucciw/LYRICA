
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, AudioWaveform, Download, FileAudio, FolderPlus,
  Headphones, Layers3, Pause, Play, Plus, Save, Search,
  SlidersHorizontal, Sparkles, Trash2, Type, Upload, X,
  ChevronLeft
} from 'lucide-react';

import {
  allProjects, deleteProject, saveProject,
  wordsFromLyrics, type Project, type Word
} from './db';

import {
  analyseEnergy, decodeAudio, waveformData
} from './audio';

import { renderWebM } from './render';

const fresh = (name = 'Untitled project'): Project => ({
  id: crypto.randomUUID(),
  name,
  artist: '',
  lyrics: '',
  words: [],
  audioName: '',
  duration: 0,
  ratio: '16:9',
  background: '#080910',
  accent: '#ffb547',
  updated: Date.now()
});

type Stored = Project & { deletedAt?: number };

const fmt = (n: number) =>
  `${Math.floor(n / 60).toString().padStart(2, '0')}:${Math.floor(n % 60).toString().padStart(2, '0')}`;

function keepTimings(old: Word[], next: Word[]): Word[] {
  const even = old.every(w => Math.abs((w.end - w.start) - (old[0].end - old[0].start)) < 0.001);
  if (even) return next;

  let a = 0;
  while (a < old.length && a < next.length && old[a].text === next[a].text) a++;
  let b = 0;
  while (b < old.length - a && b < next.length - a &&
    old[old.length - 1 - b].text === next[next.length - 1 - b].text) b++;

  const mid = next.slice(a, next.length - b);
  const oldMid = old.slice(a, old.length - b);
  const from = old[a - 1]?.end ?? 0;
  const to = old[old.length - b]?.start ?? from;
  const step = to > from ? (to - from) / (mid.length || 1) : 0.35;

  return [
    ...old.slice(0, a),
    ...mid.map((w, i) => mid.length === oldMid.length
      ? { ...oldMid[i], text: w.text }
      : { text: w.text, start: from + i * step, end: from + (i + 1) * step }),
    ...old.slice(old.length - b)
  ];
}

export default function App() {
  const [projects, setProjects] = useState<Stored[]>([]);
  const [trash, setTrash] = useState(false);
  const [project, setProject] = useState<Project | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('updated');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [wave, setWave] = useState<number[]>([]);
  const [energy, setEnergy] = useState<{ bpm: number; energy: number } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [quality, setQuality] = useState<'720p' | '1080p'>('720p');
  const [tab, setTab] = useState('lyrics');
  const [history, setHistory] = useState<Word[][]>([]);
  const [future, setFuture] = useState<Word[][]>([]);

  const audio = useRef<HTMLAudioElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    allProjects()
      .then(setProjects)
      .catch(() => setMessage('Local project storage is unavailable in this browser.'));
  }, []);

  useEffect(() => {
    if (!project) return;

    const id = setTimeout(() => {
      saveProject(project)
        .then(() => setMessage('Saved on this device'))
        .catch(() => setMessage('Could not save project. Check device storage.'));
    }, 500);

    return () => clearTimeout(id);
  }, [project]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const filtered = useMemo(
    () => projects
      
      .filter(p => Boolean(p.deletedAt) === trash)
      .filter(p => (p.name + ' ' + p.artist).toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : b.updated - a.updated),
    [projects, query, sort, trash]
  );

  async function refresh() {
    setProjects(await allProjects());
  }

  async function create() {
    const p = fresh();
    await saveProject(p);
    await refresh();
    setProject(p);
    setHistory([]);
    setFuture([]);
  }

  async function open(p: Project) {
    setProject(p);
    setTime(0);
    setPlaying(false);
    setWave([]);
    setEnergy(null);
    setHistory([]);
    setFuture([]);

    if (audioUrl) URL.revokeObjectURL(audioUrl);

    setAudioUrl(p.audio ? URL.createObjectURL(p.audio) : '');

    if (p.audio) {
      decodeAudio(new File([p.audio], p.audioName)).then(buffer => {
        setWave(waveformData(buffer));
        setEnergy(analyseEnergy(buffer));
      }).catch(() => setMessage('Could not rebuild the waveform.'));
    }
  }

  async function duplicate(p: Project) {
    try {
      await saveProject({ ...p, id: crypto.randomUUID(), name: `${p.name} copy` });
      await refresh();
    } catch {
      setMessage('Could not duplicate project. Check device storage.');
    }
  }

  async function setDeleted(p: Stored, deleted: boolean) {
    try {
      await saveProject({ ...p, deletedAt: deleted ? Date.now() : undefined } as Stored);
      await refresh();
      setMessage(deleted ? 'Moved to Trash.' : 'Project restored.');
    } catch {
      setMessage('Could not update project. Check device storage.');
    }
  }

  async function remove(id: string) {
    if (!confirm('Permanently delete this project and its imported audio?')) return;

    await deleteProject(id);

    if (project?.id === id) setProject(null);

    await refresh();
  }

  async function importAudio(f?: File) {
    if (!f || !project) return;

    if (!f.type.startsWith('audio/')) {
      setMessage('Please choose a supported audio file.');
      return;
    }

    setBusy(true);

    try {
      const buffer = await decodeAudio(f);

      const next = {
        ...project,
        audio: f,
        audioName: f.name,
        duration: buffer.duration
      };

      next.words = next.words.length
        ? next.words
        : wordsFromLyrics(next.lyrics, buffer.duration);

      setProject(next);

      if (audioUrl) URL.revokeObjectURL(audioUrl);

      setAudioUrl(URL.createObjectURL(f));
      setWave(waveformData(buffer));
      setEnergy(analyseEnergy(buffer));
      setMessage('Audio imported and analysed.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Audio import failed.');
    } finally {
      setBusy(false);
    }
  }

  function changeLyrics(value: string) {
    if (!project) return;

    const words = wordsFromLyrics(
      value,
      project.duration || Math.max(1, value.split(/\s+/).length * 0.45)
    );

    setHistory(h => [...h.slice(-30), project.words]);
    setFuture([]);
    setProject({ ...project, lyrics: value, words: keepTimings(project.words, words) });
  }

  function updateWord(i: number, key: keyof Word, value: string | number) {
    if (!project) return;

    const words = project.words.map((w, n) =>
      n === i ? { ...w, [key]: value } : w
    );

    setHistory(h => [...h.slice(-30), project.words]);
    setFuture([]);
    setProject({ ...project, words });
  }

  function seek(t: number) {
    if (!audio.current) return;

    const target = Math.max(0, Math.min(t, project?.duration || t));

    audio.current.currentTime = target;
    setTime(target);
  }

  async function toggle() {
    if (!audio.current) return;

    if (audio.current.paused) {
      try {
        await audio.current.play();
      } catch {
        setMessage('Audio playback could not start.');
      }
    } else {
      audio.current.pause();
    }
  }

  async function exportVideo() {
    if (!project) return;

    if (!project.audio) {
      setMessage('Import audio before exporting.');
      return;
    }

    setExporting(true);
    setProgress(0);

    try {
      const portrait = project.ratio === '9:16';
      const square = project.ratio === '1:1';
      const base = quality === '1080p' ? 1080 : 720;

      const w = square ? base : portrait ? Math.round(base * 9 / 16) : base;
      const h = square ? base : portrait ? base : Math.round(base * 9 / 16);

      const blob = await renderWebM(project, {
        fps,
        width: w,
        height: h,
        onProgress: setProgress
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');

      a.href = url;
      a.download = `${project.name.replace(/[^a-z0-9-_]/gi, '_')}.webm`;
      a.click();

      setTimeout(() => URL.revokeObjectURL(url), 30000);

      setMessage('Video export completed as WebM.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  }

  const currentWord = project?.words.find(
    w => time >= w.start && time <= w.end
  );

  const canvasStyle = {
    aspectRatio:
      project?.ratio === '9:16'
        ? '9 / 16'
        : project?.ratio === '1:1'
          ? '1 / 1'
          : '16 / 9'
  } as const;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="logo"><AudioWaveform /></span>
          LYRICA
        </div>

        <small className="overline">CREATIVE STUDIO</small>

        <button className="nav active" onClick={() => setProject(null)}>
          <Layers3 /> Projects
        </button>

        <div className="nav"><FileAudio /> Audio library</div>
        <div className="nav"><Sparkles /> Mood engine <em>LIVE</em></div>

        <div className="sidebar-bottom">
          <div className="mini-card">
            FEEL THE MUSIC.<br />
            <b>SEE EVERY WORD.</b>
          </div>
          <div className="device-note">
            LOCAL-FIRST WORKSPACE<br />
            PROJECTS SAVED ON DEVICE
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="top">
          <span>{project ? 'PROJECTS / EDITOR' : 'YOUR WORKSPACE / PROJECTS'}</span>
          <span className="ready">● LOCAL WORKSPACE READY</span>
        </header>

        {!project ? (
          <section className="dashboard">
            <div className="hero">
              <div>
                <small className="overline">THE LYRIC VIDEO CREATIVE SUITE</small>
                <h1>Make every<br /><i>word</i> a moment.</h1>
                <p>Shape sound into something people can see, feel and remember.</p>
                <button className="primary" onClick={create}>
                  <Plus size={16} /> Create project
                </button>
              </div>

              <div className="hero-orbit"><AudioWaveform /></div>
              <div className="hero-foot">CREATE　—　SYNC　—　STYLE　—　EXPORT</div>
            </div>

            <div className="section-title">
              <div>
                <small className="overline">YOUR CREATIVE UNIVERSE</small>
                <h2>Projects <sup>{projects.filter(p => !p.deletedAt).length.toString().padStart(2, '0')}</sup></h2>
              </div>

              <button className="outline" onClick={create}>
                <FolderPlus size={15} /> New project
              </button>
            </div>

            <div className="search">
              <Search size={16} />
              <input
                placeholder="Search projects..."
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
              <select aria-label="Sort projects" value={sort} onChange={e => setSort(e.target.value)}>
                <option value="updated">Newest</option>
                <option value="name">Name</option>
              </select>
              <button className="tiny" onClick={() => setTrash(t => !t)}>
                {trash ? 'Back' : 'Trash'}
              </button>
            </div>

            <div className="cards">
              <button className="new-card" onClick={create}>
                <Plus />
                <b>Create a new project</b>
                <small>Start with a blank canvas</small>
              </button>

              {filtered.map((p, i) => (
                <article className="project-card" key={p.id}>
                  <button className={`cover c${i % 3}`} disabled={trash} onClick={() => open(p)}>
                    <AudioWaveform />
                    <span>{trash ? 'IN TRASH' : 'OPEN PROJECT ↗'}</span>
                  </button>

                  <div className="card-row">
                    <div>
                      <b>{p.name}</b>
                      <small>{p.artist || 'No artist set'}</small>
                    </div>

                    <button className="tiny" onClick={() => trash ? setDeleted(p, false) : duplicate(p)}>
                      {trash ? 'Restore' : 'Copy'}
                    </button>

                    <button
                      className="icon"
                      onClick={() => trash ? remove(p.id) : setDeleted(p, true)}
                      aria-label="Delete project"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <small className="updated">
                    UPDATED {new Date(p.updated).toLocaleDateString()}
                  </small>
                </article>
              ))}
            </div>

            {!filtered.length && (
              <p className="empty">{trash ? 'Trash is empty.' : 'No projects yet. Create one to begin.'}</p>
            )}
          </section>
        ) : (
          <section className="editor">
            <div className="editor-head">
              <button
                className="back"
                onClick={() => {
                  setProject(null);
                  refresh();
                }}
              >
                <ChevronLeft /> Projects
              </button>

              <div className="project-title">
                <input
                  aria-label="Project title"
                  value={project.name}
                  onChange={e => setProject({ ...project, name: e.target.value })}
                />

                <input
                  aria-label="Artist name"
                  placeholder="Artist / creator"
                  value={project.artist}
                  onChange={e => setProject({ ...project, artist: e.target.value })}
                />
              </div>

              <button
                className="save"
                onClick={() => saveProject(project).then(() => setMessage('Saved successfully'))}
              >
                <Save size={15} /> Save
              </button>
            </div>

            <div className="editor-grid">
              <section className="left-panel">
                <div className="tabs">
                  <button className={tab === 'lyrics' ? 'chosen' : ''} onClick={() => setTab('lyrics')}>
                    <Type /> Lyrics
                  </button>

                  <button className={tab === 'audio' ? 'chosen' : ''} onClick={() => setTab('audio')}>
                    <Headphones /> Audio
                  </button>

                  <button className={tab === 'style' ? 'chosen' : ''} onClick={() => setTab('style')}>
                    <SlidersHorizontal /> Style
                  </button>
                </div>

                {tab === 'lyrics' && (
                  <>
                    <div className="panel-title">
                      <small className="overline">01 / WORDS</small>
                      <h3>Lyrics studio</h3>
                    </div>

                    <textarea
                      className="lyrics"
                      placeholder="Paste your lyrics here. Each word becomes an editable timing point."
                      value={project.lyrics}
                      onChange={e => changeLyrics(e.target.value)}
                    />

                    <div className="row-between">
                      <small>{project.words.length} WORD TIMING POINTS</small>

                      <span>
                        <button
                          className="tiny"
                          disabled={!history.length}
                          onClick={() => {
                            const prev = history[history.length - 1];
                            setFuture(f => [...f, project.words]);
                            setHistory(h => h.slice(0, -1));
                            setProject({ ...project, words: prev });
                          }}
                        >
                          ↶ Undo
                        </button>

                        <button
                          className="tiny"
                          disabled={!future.length}
                          onClick={() => {
                            const next = future[future.length - 1];
                            setHistory(h => [...h, project.words]);
                            setFuture(f => f.slice(0, -1));
                            setProject({ ...project, words: next });
                          }}
                        >
                          ↷ Redo
                        </button>
                      </span>
                    </div>

                    <div className="word-list">
                      {project.words.map((w, i) => (
                        <div
                          className={`word-row ${currentWord === w ? 'is-current' : ''}`}
                          key={i}
                        >
                          <b>{w.text}</b>

                          <label>
                            IN
                            <input
                              type="number"
                              min="0"
                              step=".01"
                              value={w.start.toFixed(2)}
                              onChange={e => updateWord(i, 'start', Math.max(0, Number(e.target.value)))}
                            />
                          </label>

                          <label>
                            OUT
                            <input
                              type="number"
                              min="0"
                              step=".01"
                              value={w.end.toFixed(2)}
                              onChange={e => updateWord(i, 'end', Math.max(w.start + .01, Number(e.target.value)))}
                            />
                          </label>

                          <button className="tiny" onClick={() => seek(w.start)}>GO</button>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {tab === 'audio' && (
                  <>
                    <div className="panel-title">
                      <small className="overline">02 / SOUND</small>
                      <h3>Audio studio</h3>
                    </div>

                    <button
                      className="upload"
                      disabled={busy}
                      onClick={() => fileInput.current?.click()}
                    >
                      <Upload />
                      <b>{busy ? 'Analysing audio…' : project.audioName || 'Import audio'}</b>
                      <small>Choose MP3, WAV, M4A or another browser-supported format</small>
                    </button>

                    <input
                      ref={fileInput}
                      hidden
                      type="file"
                      accept="audio/*"
                      onChange={e => importAudio(e.target.files?.[0])}
                    />

                    {energy && (
                      <div className="analysis">
                        <div>
                          <small>ESTIMATED TEMPO</small>
                          <b>{energy.bpm ? `${energy.bpm} BPM` : 'Not detected'}</b>
                        </div>

                        <div>
                          <small>AVERAGE ENERGY</small>
                          <b>{energy.energy}/100</b>
                        </div>
                      </div>
                    )}

                    <p className="hint">
                      Beat and energy analysis is an estimate from the audio waveform.
                      It does not identify vocals or generate AI word timestamps.
                    </p>
                  </>
                )}

                {tab === 'style' && (
                  <>
                    <div className="panel-title">
                      <small className="overline">03 / LOOK</small>
                      <h3>Typography & canvas</h3>
                    </div>

                    <label className="control">
                      CANVAS FORMAT
                      <select
                        value={project.ratio}
                        onChange={e => setProject({ ...project, ratio: e.target.value as Project['ratio'] })}
                      >
                        <option>16:9</option>
                        <option>9:16</option>
                        <option>1:1</option>
                      </select>
                    </label>

                    <label className="control">
                      BACKGROUND COLOR
                      <input
                        type="color"
                        value={project.background}
                        onChange={e => setProject({ ...project, background: e.target.value })}
                      />
                    </label>

                    <label className="control">
                      LYRIC ACCENT
                      <input
                        type="color"
                        value={project.accent}
                        onChange={e => setProject({ ...project, accent: e.target.value })}
                      />
                    </label>

                    <p className="hint">
                      These settings affect the preview and exported video.
                      More font, motion and keyframe controls are not included in this build.
                    </p>
                  </>
                )}
              </section>

              <section className="preview-panel">
                <div className="preview-head">
                  <div>
                    <small className="overline">04 / CANVAS</small>
                    <h3>Live composition</h3>
                  </div>
                  <span className="tag">PREVIEW</span>
                </div>

                <div className="preview-wrap">
                  <div
                    className="canvas"
                    style={{ ...canvasStyle, background: project.background }}
                  >
                    <div className="canvas-glow" />
                    <span className="canvas-brand">LYRICA VISUAL</span>

                    <strong style={{ color: currentWord ? project.accent : '#f4f3fa' }}>
                      {currentWord?.text || 'Your lyrics'}<i>.</i>
                    </strong>

                    <small>FEEL THE MUSIC. SEE EVERY WORD.</small>
                    <span className="canvas-time">{fmt(time)}</span>
                  </div>
                </div>

                <div className="player">
                  <button className="play" onClick={toggle} disabled={!project.audio}>
                    {playing ? <Pause /> : <Play />}
                  </button>

                  <span>{fmt(time)}</span>

                  <input
                    aria-label="Audio position"
                    type="range"
                    min="0"
                    max={project.duration || 1}
                    step=".01"
                    value={time}
                    onChange={e => seek(Number(e.target.value))}
                  />

                  <span>{fmt(project.duration)}</span>
                </div>

                {project.audio && (
                  <audio
                    ref={audio}
                    src={audioUrl}
                    onTimeUpdate={() => setTime(audio.current?.currentTime || 0)}
                    onPlay={() => setPlaying(true)}
                    onPause={() => setPlaying(false)}
                    onEnded={() => setPlaying(false)}
                  />
                )}

                <div className="wave">
                  <div className="wave-label">
                    <Activity size={13} /> WAVEFORM
                  </div>

                  <div className="bars">
                    {wave.length ? (
                      wave.map((v, i) => (
                        <button
                          key={i}
                          style={{ height: `${Math.max(3, v * 100)}%` }}
                          onClick={() => seek(project.duration * i / wave.length)}
                          aria-label={`Seek to ${fmt(project.duration * i / wave.length)}`}
                        />
                      ))
                    ) : (
                      <span>Import audio to inspect its waveform</span>
                    )}
                  </div>
                </div>

                <div className="timeline-head">
                  <b><Layers3 size={14} /> TIMELINE</b>
                  <small>WORD-LEVEL EDITING</small>
                </div>

                <div className="timeline">
                  <div className="ruler">
                    00:00　　　00:10　　　00:20　　　00:30　　　00:40
                  </div>

                  <div className="track audio-track">
                    ♪　{project.audioName || 'AUDIO — NOT LOADED'}
                  </div>

                  <div className="track lyric-track">
                    T　{project.words.length ? `${project.words.length} timed words` : 'LYRICS — ADD TEXT'}
                  </div>
                </div>
              </section>
            </div>

            <section className="export-bar">
              <div>
                <small className="overline">05 / DELIVERY</small>
                <b>Export video</b>
                <small>Rendered locally in your browser</small>
              </div>

              <select
                value={quality}
                onChange={e => setQuality(e.target.value as '720p' | '1080p')}
              >
                <option>720p</option>
                <option>1080p</option>
              </select>

              <select
                value={fps}
                onChange={e => setFps(Number(e.target.value) as 24 | 30 | 60)}
              >
                <option value={24}>24 FPS</option>
                <option value={30}>30 FPS</option>
                <option value={60}>60 FPS</option>
              </select>

              <button
                className="primary"
                disabled={exporting || !project.audio}
                onClick={exportVideo}
              >
                {exporting ? (
                  <><Activity /> Rendering {progress}%</>
                ) : (
                  <><Download /> Export WebM</>
                )}
              </button>
            </section>
          </section>
        )}

        {message && (
          <div className="toast" role="status">
            {message}
            <button onClick={() => setMessage('')}>
              <X size={14} />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
