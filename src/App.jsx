import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, Aperture, AudioWaveform, BadgeInfo, Check, ChevronRight, CircleHelp, Crop,
  Download, Film, FolderOpen, Gauge, Grid3X3, Image as ImageIcon, Info, Layers3,
  Menu, Moon, Palette, Play, RotateCcw, ScanSearch, Scissors, Settings, ShieldCheck,
  SlidersHorizontal, Sparkles, Sun, Upload, Video, WandSparkles, X, Zap
} from 'lucide-react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

const imageTools = [
  { id: 'grid', label: 'Grid Overlay', description: 'Buat grid untuk menggambar, komposisi, dan blocking.', icon: Grid3X3, color: 'cyan' },
  { id: 'image', label: 'Kompres Gambar', description: 'Perkecil ukuran JPG, PNG, dan WebP tanpa ribet.', icon: ImageIcon, color: 'green' },
  { id: 'resize', label: 'Resize & Crop', description: 'Ubah ukuran dan rasio gambar sesuai kebutuhan.', icon: Crop, color: 'gold' },
  { id: 'upscale', label: 'Upscale (Non-AI)', description: 'Perbesar 2× atau 4× dengan interpolasi browser.', icon: WandSparkles, color: 'purple' },
  { id: 'sharpen', label: 'Sharpen & Enhance', description: 'Pertajam dan tingkatkan tampilan gambar.', icon: Sparkles, color: 'blue' },
];
const videoTools = [
  { id: 'video', label: 'Kompres Video', description: 'Kompres MP4 dan WebM dengan CRF yang bisa diatur.', icon: Film, color: 'red' },
  { id: 'video-resize', label: 'Resize Video', description: 'Ubah video ke 480p, 720p, 1080p, atau 4K.', icon: Layers3, color: 'purple' },
  { id: 'video-upscale', label: 'Upscale Video', description: 'Naikkan resolusi dengan proses non-AI.', icon: WandSparkles, color: 'purple' },
  { id: 'convert', label: 'Konversi Format', description: 'Ekspor video ke MP4, WebM, atau GIF.', icon: AudioWaveform, color: 'blue' },
  { id: 'fps', label: 'Ubah FPS', description: 'Sesuaikan frame rate untuk kebutuhan produksi.', icon: Gauge, color: 'gold' },
  { id: 'trim', label: 'Potong (Trim) & Crop', description: 'Potong dan atur area video dengan FFmpeg.', icon: Scissors, color: 'red' },
];
const allTools = [...imageTools, ...videoTools];

function saveBlob(blob, name) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function formatBytes(value) {
  if (!Number.isFinite(value)) return '—';
  const units = ['B', 'KB', 'MB', 'GB']; let i = 0; let size = value;
  while (size >= 1024 && i < units.length - 1) { size /= 1024; i += 1; }
  return `${size.toFixed(i ? 2 : 0)} ${units[i]}`;
}
function FilePicker({ accept, onFile, compact = false }) {
  return <label className={`file-picker ${compact ? 'compact' : ''}`}><Upload size={compact ? 15 : 18} /><span>{compact ? 'Pilih file' : 'Pilih atau seret file ke sini'}</span><input type="file" accept={accept} onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} /></label>;
}

function App() {
  const [active, setActive] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(true);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [message, setMessage] = useState('Sistem siap digunakan.');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(3);
  const [lineColor, setLineColor] = useState('#6bdcff');
  const [opacity, setOpacity] = useState(75);
  const [thickness, setThickness] = useState(2);
  const [labels, setLabels] = useState(true);
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [quality, setQuality] = useState(82);
  const [outFormat, setOutFormat] = useState('image/webp');
  const [scale, setScale] = useState(1);
  const [sharp, setSharp] = useState(0);
  const [vWidth, setVWidth] = useState(1280);
  const [crf, setCrf] = useState(28);
  const [fps, setFps] = useState(30);
  const [vFormat, setVFormat] = useState('mp4');
  const [info, setInfo] = useState(null);
  const [ffmpegReady, setFfmpegReady] = useState(false);
  const canvasRef = useRef(null);
  const ffmpegRef = useRef(null);

  useEffect(() => {
    if (!file) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const currentTool = allTools.find((tool) => tool.id === active);
  const isImageTool = ['grid', 'image', 'resize', 'upscale', 'sharpen'].includes(active);
  const isVideoTool = ['video', 'video-resize', 'video-upscale', 'convert', 'fps', 'trim'].includes(active);
  const normalizedTool = ['resize', 'upscale', 'sharpen'].includes(active) ? 'image' : ['video-resize', 'video-upscale', 'convert', 'fps', 'trim'].includes(active) ? 'video' : active;

  function navigate(id) { setActive(id); setMobileOpen(false); setError(''); setMessage('Sistem siap digunakan.'); if (id !== 'inspect') setInfo(null); }
  function chooseFile(selected) { setFile(selected); setInfo(null); setError(''); setMessage(`File siap diproses: ${selected.name}`); }
  function resetWorkspace() { setFile(null); setInfo(null); setError(''); setProgress(0); setMessage('Workspace dibersihkan.'); if (canvasRef.current) canvasRef.current.removeAttribute('src'); }

  function drawGrid() {
    if (!file || !preview) return;
    const image = new Image(); image.onload = () => {
      const canvas = canvasRef.current; canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0); ctx.strokeStyle = lineColor; ctx.fillStyle = lineColor; ctx.globalAlpha = opacity / 100; ctx.lineWidth = thickness * Math.max(1, image.width / 1200);
      for (let x = 1; x < cols; x += 1) { const point = x * image.width / cols; ctx.beginPath(); ctx.moveTo(point, 0); ctx.lineTo(point, image.height); ctx.stroke(); }
      for (let y = 1; y < rows; y += 1) { const point = y * image.height / rows; ctx.beginPath(); ctx.moveTo(0, point); ctx.lineTo(image.width, point); ctx.stroke(); }
      if (labels) { ctx.globalAlpha = 1; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${Math.max(14, image.width / 70)}px Arial`; for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) { const x = (c + 0.5) * image.width / cols; const y = (r + 0.5) * image.height / rows; ctx.fillStyle = 'rgba(4,13,25,.72)'; ctx.fillRect(x - 26, y - 16, 52, 32); ctx.fillStyle = '#fff'; ctx.fillText(`${String.fromCharCode(65 + (c % 26))}${r + 1}`, x, y); } }
      setMessage(`Grid ${cols} × ${rows} berhasil dibuat.`);
    }; image.src = preview;
  }
  async function processImage() {
    if (!file || !preview) return; setBusy(true); setError('');
    try {
      const image = new Image(); image.src = preview; await image.decode(); let w = Math.round(width || image.naturalWidth); let h = Math.round(height || image.naturalHeight);
      if (scale > 1) { w = image.naturalWidth * scale; h = image.naturalHeight * scale; }
      const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; const ctx = canvas.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(image, 0, 0, w, h);
      if (sharp > 0) { const pixels = ctx.getImageData(0, 0, w, h); const copy = new Uint8ClampedArray(pixels.data); const amount = sharp / 100; for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) for (let channel = 0; channel < 3; channel += 1) { const index = (y * w + x) * 4; pixels.data[index + channel] = Math.max(0, Math.min(255, copy[index + channel] * (1 + 4 * amount) - amount * (copy[index - 4 + channel] + copy[index + 4 + channel] + copy[index - w * 4 + channel] + copy[index + w * 4 + channel]))); } ctx.putImageData(pixels, 0, 0); }
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, outFormat, quality / 100)); if (!blob) throw new Error('Format tidak dapat diekspor browser.'); saveBlob(blob, `bd-studios-${w}x${h}.${outFormat === 'image/jpeg' ? 'jpg' : outFormat.split('/')[1]}`); setMessage(`Selesai diproses • ${w} × ${h} • ${formatBytes(blob.size)}`);
    } catch (processingError) { setError(processingError.message || 'Pemrosesan gambar gagal.'); } finally { setBusy(false); }
  }
  async function loadFfmpeg() {
    if (ffmpegRef.current) return ffmpegRef.current; setBusy(true); setMessage('Memuat FFmpeg WebAssembly…');
    try { const engine = new FFmpeg(); engine.on('progress', ({ progress: value }) => setProgress(Math.round(value * 100))); engine.on('log', ({ message: logMessage }) => { if (/error|failed|invalid/i.test(logMessage)) setError(logMessage); }); const base = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd'; const coreURL = await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript'); const wasmURL = await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm'); await engine.load({ coreURL, wasmURL }); ffmpegRef.current = engine; setFfmpegReady(true); setMessage('Mesin video siap.'); return engine; } catch (loadError) { setError(`FFmpeg gagal dimuat: ${loadError.message}`); throw loadError; } finally { setBusy(false); }
  }
  async function processVideo() {
    if (!file) return; setBusy(true); setProgress(0); setError('');
    try { const engine = await loadFfmpeg(); const extension = file.name.split('.').pop()?.toLowerCase() || 'mp4'; const input = `input.${extension}`; const output = `output.${vFormat}`; try { await engine.deleteFile(input); } catch {} try { await engine.deleteFile(output); } catch {} await engine.writeFile(input, await fetchFile(file)); let args = ['-y', '-i', input, '-vf', `scale=${vWidth}:-2,fps=${fps}`]; if (vFormat === 'mp4') args.push('-map', '0:v:0', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'); else if (vFormat === 'webm') args.push('-map', '0:v:0', '-map', '0:a?', '-c:v', 'libvpx-vp9', '-crf', String(crf), '-b:v', '0', '-c:a', 'libopus'); else args = ['-y', '-i', input, '-vf', `fps=${Math.min(fps, 20)},scale=${Math.min(vWidth, 960)}:-1`, '-an', '-loop', '0']; args.push(output); setMessage(vFormat === 'gif' ? 'Membuat GIF tanpa audio…' : 'Memproses video dan mempertahankan audio jika tersedia…'); await engine.exec(args); const data = await engine.readFile(output); const mime = vFormat === 'mp4' ? 'video/mp4' : vFormat === 'webm' ? 'video/webm' : 'image/gif'; saveBlob(new Blob([data], { type: mime }), `bd-studios-output.${vFormat}`); setMessage(vFormat === 'gif' ? `GIF selesai tanpa audio • ${formatBytes(data.length)}` : `Video selesai dengan audio jika tersedia • ${formatBytes(data.length)}`); } catch (processingError) { setError(processingError.message || 'Pemrosesan video gagal.'); } finally { setBusy(false); }
  }
  async function inspectFile() {
    if (!file || !preview) return; setError('');
    if (file.type.startsWith('image/')) { const image = new Image(); image.src = preview; await image.decode(); setInfo({ 'Nama file': file.name, 'Format': file.type, 'Ukuran file': formatBytes(file.size), 'Resolusi': `${image.naturalWidth} × ${image.naturalHeight}`, 'Rasio': (image.naturalWidth / image.naturalHeight).toFixed(2), 'MIME type': file.type, 'Last modified': new Date(file.lastModified).toLocaleString('id-ID') }); } else { const video = document.createElement('video'); video.preload = 'metadata'; video.src = preview; video.onloadedmetadata = () => setInfo({ 'Nama file': file.name, 'Format': file.type || 'Video', 'Ukuran file': formatBytes(file.size), 'Resolusi': `${video.videoWidth} × ${video.videoHeight}`, 'Durasi': `${video.duration.toFixed(2)} detik`, 'MIME type': file.type || '—' }); }
    setMessage('Informasi file berhasil dibaca.');
  }

  const cards = [imageTools[0], imageTools[1], imageTools[2], imageTools[3], videoTools[0], videoTools[1]];
  return <div className={`bd-app ${dark ? '' : 'light-mode'}`}>
    <header className="brand-banner"><div className="banner-overlay"><div className="brand-lockup"><div className="brand-badge">BD<small>STUDIOS<br />BLITAR</small></div><div><h1>BD STUDIOS</h1><h2>MEDIA TOOLKIT</h2><p>Tools Kreator Film, Animasi, MV &amp; Konten Visual</p></div></div><div className="banner-actions"><button className="banner-tab active" onClick={() => navigate('dashboard')}><span>⌂</span> Beranda</button><button className="banner-tab" onClick={() => navigate('image')}><ImageIcon /> Gambar</button><button className="banner-tab" onClick={() => navigate('video')}><Video /> Video</button><button className="banner-tab" onClick={() => navigate('inspect')}><Layers3 /> Alat Lain</button><button className="icon-tab" onClick={() => setDark((value) => !value)}>{dark ? <Sun /> : <Moon />}</button><button className="icon-tab" onClick={() => navigate('settings')}><Settings /></button><button className="icon-tab" onClick={() => navigate('about')}><Info /></button></div></div></header>
    <button className="mobile-menu" onClick={() => setMobileOpen(true)}><Menu /></button>
    <div className="app-body">
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}><div className="mobile-side-head"><b>BD STUDIOS</b><button onClick={() => setMobileOpen(false)}><X /></button></div><button className={`side-nav ${active === 'dashboard' ? 'active' : ''}`} onClick={() => navigate('dashboard')}><SlidersHorizontal /> Dashboard</button><div className="side-heading">Image Tools</div>{imageTools.map((tool) => <button className={`side-nav ${active === tool.id ? 'active' : ''}`} key={tool.id} onClick={() => navigate(tool.id)}><tool.icon /> {tool.label}</button>)}<div className="side-heading">Video Tools</div>{videoTools.map((tool) => <button className={`side-nav ${active === tool.id ? 'active' : ''}`} key={tool.id} onClick={() => navigate(tool.id)}><tool.icon /> {tool.label}</button>)}<div className="side-heading">Media Info</div><button className={`side-nav ${active === 'inspect' ? 'active' : ''}`} onClick={() => navigate('inspect')}><ScanSearch /> Info Gambar &amp; Video</button><button className={`side-nav ${active === 'about' ? 'active' : ''}`} onClick={() => navigate('about')}><BadgeInfo /> Tentang Aplikasi</button><div className="side-safe"><ShieldCheck /><span>Proses di browser<br /><b>File tidak dikirim ke server</b></span></div></aside>
      <main className="main-content">
        {active === 'dashboard' ? <><section className="dashboard-intro"><div><div className="kicker"><Zap size={14} /> BD STUDIOS BLITAR</div><h2>Professional tools for<br /><em>visual creators.</em></h2><p>Platform pengolahan gambar dan video langsung di browser. Cepat, privat, dan tanpa AI.</p></div><div className="intro-status"><span className="online-dot" /> LOCAL PROCESSING<br /><small>Semua file tetap di perangkatmu</small></div></section><section className="section-title"><div><h3>Tools Kreator</h3><p>Pilih alat yang ingin kamu gunakan.</p></div><span>06 TOOLS</span></section><div className="dashboard-grid">{cards.map((tool) => <button className={`feature-card ${tool.color}`} key={tool.id} onClick={() => navigate(tool.id)}><div className="feature-preview">{tool.id === 'grid' ? <div className="mock-grid"><div /><div /><div /><div /></div> : tool.id === 'image' ? <div className="mock-photo"><span className="sun" /><span className="mountain one" /><span className="mountain two" /><small>5.8 MB → 980 KB</small></div> : tool.id === 'resize' ? <div className="mock-crop"><Crop size={48} /><i /><i /><i /><i /></div> : tool.id === 'upscale' ? <div className="mock-upscale"><WandSparkles size={44} /><span>1×</span><b>4×</b></div> : tool.id === 'video' ? <div className="mock-video"><Film size={45} /><Play size={21} /></div> : <div className="mock-video-frame"><div /><Play size={31} /></div>}</div><div className="feature-copy"><div className="feature-icon"><tool.icon /></div><h4>{tool.label}</h4><p>{tool.description}</p><span className="open-tool">Buka Tool <ChevronRight size={16} /></span></div></button>)}</div><div className="dashboard-bottom"><div className="info-card"><Info /><div><b>Informasi Media</b><p>Lihat detail lengkap file gambar atau video: resolusi, ukuran, durasi, format, codec, dan FPS.</p></div><button onClick={() => navigate('inspect')}>Buka Tool <ChevronRight size={15} /></button></div><div className="supported-card"><Layers3 /><div><b>Format yang Didukung</b><div><span>JPG</span><span>PNG</span><span>WebP</span><span>MP4</span><span>WebM</span><span>MOV</span><span>AVI</span></div></div></div></div><div className="promise-strip"><span><Zap /> <b>Proses di Browser</b><small>Tanpa Upload</small></span><span><ShieldCheck /> <b>Privasi Aman</b><small>File Tidak Dikirim ke Server</small></span><span><Gauge /> <b>Cepat &amp; Ringan</b><small>Berbasis WebAssembly</small></span><span><Aperture /> <b>Akses di Mana Saja</b><small>PC, Laptop, Tablet, HP</small></span></div></> : active === 'about' ? <About /> : active === 'settings' ? <SettingsPage dark={dark} setDark={setDark} /> : <ToolPage title={currentTool?.label || 'Media Inspector'} description={currentTool?.description || 'Baca informasi file media.'} file={file} preview={preview} chooseFile={chooseFile} resetWorkspace={resetWorkspace} active={normalizedTool === 'inspect' ? 'inspect' : normalizedTool} isImageTool={isImageTool} isVideoTool={isVideoTool} busy={busy} message={message} error={error} progress={progress} canvasRef={canvasRef} info={info} inspectFile={inspectFile} drawGrid={drawGrid} processImage={processImage} processVideo={processVideo} loadFfmpeg={loadFfmpeg} ffmpegReady={ffmpegReady} settings={{ rows, setRows, cols, setCols, lineColor, setLineColor, opacity, setOpacity, thickness, setThickness, labels, setLabels, width, setWidth, height, setHeight, quality, setQuality, outFormat, setOutFormat, scale, setScale, sharp, setSharp, vWidth, setVWidth, crf, setCrf, fps, setFps, vFormat, setVFormat }} />}
        <footer><span>© 2026 BD STUDIOS BLITAR — ALL RIGHTS RESERVED.</span><span>PROFESSIONAL IMAGE &amp; VIDEO PROCESSING TOOLS</span></footer>
      </main>
    </div>
  </div>;
}

function ToolPage({ title, description, file, preview, chooseFile, resetWorkspace, active, isImageTool, isVideoTool, busy, message, error, progress, canvasRef, info, inspectFile, drawGrid, processImage, processVideo, loadFfmpeg, ffmpegReady, settings }) {
  const s = settings;
  return <section className="tool-page"><div className="page-heading"><div><div className="kicker">BD STUDIOS MEDIA LAB</div><h2>{title}</h2><p>{description}</p></div><span className="browser-badge"><ShieldCheck size={15} /> BROWSER-BASED</span></div><div className="tool-layout"><div className="control-panel"><div className="panel-heading"><Settings size={18} /><div><b>Pengaturan Tool</b><small>Atur proses sesuai kebutuhan</small></div></div><label className="control-label">FILE SUMBER</label><FilePicker accept={isVideoTool ? 'video/*' : 'image/*,video/*'} onFile={chooseFile} compact />{file && <div className="file-line"><FolderOpen size={15} /><span>{file.name}<small>{formatBytes(file.size)}</small></span><button onClick={resetWorkspace}>×</button></div>}{active === 'grid' && <><div className="control-row"><Field label="Baris"><input type="number" min="1" max="30" value={s.rows} onChange={(e) => s.setRows(+e.target.value)} /></Field><Field label="Kolom"><input type="number" min="1" max="30" value={s.cols} onChange={(e) => s.setCols(+e.target.value)} /></Field></div><div className="preset-row">{[2, 3, 4, 5, 8, 10].map((n) => <button key={n} onClick={() => { s.setRows(n); s.setCols(n); }}>{n}×{n}</button>)}</div><Field label="Warna garis"><input type="color" value={s.lineColor} onChange={(e) => s.setLineColor(e.target.value)} /></Field><Field label={`Opacity ${s.opacity}%`}><input type="range" min="10" max="100" value={s.opacity} onChange={(e) => s.setOpacity(+e.target.value)} /></Field><label className="check-line"><input type="checkbox" checked={s.labels} onChange={(e) => s.setLabels(e.target.checked)} /> Tampilkan label koordinat</label><button className="action-button cyan" disabled={!file} onClick={drawGrid}><Grid3X3 size={16} /> Buat Grid Overlay</button><button className="secondary-button" disabled={!file} onClick={() => canvasRef.current?.toBlob((blob) => blob && saveBlob(blob, 'bd-studios-grid.png'))}><Download size={15} /> Download PNG</button></>}{(active === 'image') && <><div className="control-row"><Field label="Lebar (px)"><input type="number" value={s.width} onChange={(e) => s.setWidth(+e.target.value)} /></Field><Field label="Tinggi (px)"><input type="number" value={s.height} onChange={(e) => s.setHeight(+e.target.value)} /></Field></div><Field label="Ukuran / Upscale"><select value={s.scale} onChange={(e) => s.setScale(+e.target.value)}><option value="1">Ukuran khusus</option><option value="2">Upscale 2× non-AI</option><option value="4">Upscale 4× non-AI</option></select></Field><Field label="Format keluaran"><select value={s.outFormat} onChange={(e) => s.setOutFormat(e.target.value)}><option value="image/webp">WebP</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></Field><Field label={`Kualitas ${s.quality}%`}><input type="range" min="20" max="100" value={s.quality} onChange={(e) => s.setQuality(+e.target.value)} /></Field><Field label={`Sharpen ${s.sharp}%`}><input type="range" min="0" max="100" value={s.sharp} onChange={(e) => s.setSharp(+e.target.value)} /></Field><button className="action-button green" disabled={!file || busy} onClick={processImage}><Download size={16} /> Proses &amp; Download</button></>}{active === 'video' && <><Field label="Lebar keluaran"><input type="number" value={s.vWidth} onChange={(e) => s.setVWidth(+e.target.value)} /></Field><Field label="Format"><select value={s.vFormat} onChange={(e) => s.setVFormat(e.target.value)}><option value="mp4">MP4 (H.264) · audio</option><option value="webm">WebM (VP9) · audio</option><option value="gif">GIF · tanpa audio</option></select></Field><Field label={`CRF ${s.crf}`}><input type="range" min="18" max="40" value={s.crf} onChange={(e) => s.setCrf(+e.target.value)} /></Field><Field label={`Frame rate ${s.fps} FPS`}><select value={s.fps} onChange={(e) => s.setFps(+e.target.value)}>{[24, 25, 30, 50, 60].map((value) => <option key={value}>{value}</option>)}</select></Field><button className="action-button red" disabled={!file || busy} onClick={processVideo}><Play size={16} /> Proses Video</button><button className="secondary-button" disabled={busy} onClick={loadFfmpeg}><RotateCcw size={15} /> {ffmpegReady ? 'FFmpeg siap' : 'Siapkan FFmpeg'}</button>{progress > 0 && <div className="progress-bar"><span style={{ width: `${progress}%` }} /></div>}</>}{active === 'inspect' && <button className="action-button blue" disabled={!file} onClick={inspectFile}><ScanSearch size={16} /> Analisis File</button>}<div className={`status-line ${error ? 'error' : ''}`}><span />{error || message}</div></div><div className="result-panel"><div className="result-heading"><div><b>Preview &amp; Hasil</b><small>Pratinjau pemrosesan</small></div><span><i /> READY</span></div>{file && preview ? <div className="media-preview">{file.type.startsWith('image/') ? <><img src={preview} alt="Preview sumber" /><canvas ref={canvasRef} /></> : <video src={preview} controls />}</div> : <div className="empty-preview"><div><Upload size={28} /></div><b>Belum ada file dipilih</b><p>Unggah file untuk mulai menggunakan tool.</p><FilePicker accept={isVideoTool ? 'video/*' : 'image/*,video/*'} onFile={chooseFile} compact /></div>}{info && <div className="info-grid">{Object.entries(info).map(([key, value]) => <div key={key}><small>{key}</small><b>{value}</b></div>)}</div>}<div className="result-footer"><span><ShieldCheck size={14} /> File tetap di perangkat</span><span>{file ? formatBytes(file.size) : '—'}</span></div></div></div></section>;
}
function Field({ label, children }) { return <label className="field-control"><span>{label}</span>{children}</label>; }
function About() { return <section className="simple-page"><div className="kicker">BD STUDIOS BLITAR</div><h2>BD STUDIOS TOOLKIT</h2><p>Professional Image &amp; Video Processing Tools.</p><div className="about-card"><ShieldCheck size={34} /><div><b>Pemrosesan lokal, privasi utama.</b><p>Aplikasi ini menggunakan Canvas API dan FFmpeg.wasm untuk mengolah media langsung di browser. Tidak ada AI, tidak ada upload otomatis, dan tidak ada penyimpanan file permanen.</p><small>Version 1.0.0 · React · Vite · Canvas API · FFmpeg.wasm</small></div></div></section>; }
function SettingsPage({ dark, setDark }) { return <section className="simple-page"><div className="kicker">PREFERENCES</div><h2>Settings</h2><p>Atur pengalaman BD Studios Toolkit di perangkatmu.</p><div className="settings-card"><div><b>Theme</b><small>Ubah tampilan gelap atau terang.</small></div><button className="theme-toggle" onClick={() => setDark((value) => !value)}>{dark ? <Moon size={16} /> : <Sun size={16} />} {dark ? 'Dark mode' : 'Light mode'}</button></div></section>; }

export default App;
