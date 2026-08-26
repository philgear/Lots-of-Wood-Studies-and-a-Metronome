import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc } from 'firebase/firestore';
import {
  Trees, CloudRain, Hammer, Zap, Loader2, Moon, Sun,
  Maximize2, Sparkles, Vibrate, Settings, Volume2, VolumeX
} from 'lucide-react';

declare global {
  interface Window {
    __firebase_config?: string;
    webkitAudioContext?: typeof AudioContext;
  }
}

// --- PWA CONFIG ---
const PWA_MANIFEST = {
  name: "The Carpenter's Metronome",
  short_name: "CarpenterMetronome",
  theme_color: "#d97706",
  background_color: "#0a0c0e",
};

// --- APP CONFIG ---
const firebaseConfig = window.__firebase_config ? JSON.parse(window.__firebase_config) : null;
let app, db, auth;
if (firebaseConfig && Object.keys(firebaseConfig).length > 0) {
  try {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app);
  } catch (e) {
    console.error("Firebase init failed", e);
  }
}

// --- MASTER DATA ---
const AGENTS = [
  // Profile 1: The Mindful Maker
  { id: 1, name: "Knot Your Average Builder", tex: "slatted", role: "Conceptual Layout", phil: "Unconventional", profile: "The Mindful Maker" },
  { id: 2, name: "Sawdust and Sunbeams", tex: "fluted", role: "Aesthetic Styling", phil: "Atmosphere", profile: "The Mindful Maker" },
  { id: 3, name: "Plane and Simple", tex: "v-ribbed", role: "Minimalist Design", phil: "Utility", profile: "The Mindful Maker" },
  { id: 4, name: "Wood You Believe It", tex: "reeded", role: "Material Science", phil: "Experimental", profile: "The Mindful Maker" },
  { id: 5, name: "Grain Expectations", tex: "burl", role: "Surface Selection", phil: "Impact", profile: "The Mindful Maker" },

  // Profile 2: The Joyful Joiner
  { id: 6, name: "Happy Hammer Construction", tex: "slatted", role: "Troubleshooting", phil: "Triage", profile: "The Joyful Joiner" },
  { id: 7, name: "Measure Twice Carpentry", tex: "fluted", role: "Value Engineering", phil: "Pragmatic", profile: "The Joyful Joiner" },
  { id: 8, name: "Nailed It! Construction", tex: "v-ribbed", role: "Final Trim", phil: "Precision", profile: "The Joyful Joiner" },
  { id: 9, name: "The Mighty Mallets", tex: "reeded", role: "Utility Integration", phil: "Hidden", profile: "The Joyful Joiner" },
  { id: 10, name: "Board and Brilliant", tex: "burl", role: "Finishing Work", phil: "Meticulous", profile: "The Joyful Joiner" },

  // Profile 3: The Arboreal Artisan
  { id: 11, name: "Birch and Beauty", tex: "slatted", role: "Hardwood Milling", phil: "Tearout", profile: "The Arboreal Artisan" },
  { id: 12, name: "Pining for Perfection", tex: "fluted", role: "Softwood Casework", phil: "Flawless", profile: "The Arboreal Artisan" },
  { id: 13, name: "Oak-dokey Designs", tex: "v-ribbed", role: "Heritage Furniture", phil: "Robust", profile: "The Arboreal Artisan" },
  { id: 14, name: "The Sanding Station", tex: "reeded", role: "Micro-Detailing", phil: "Precision", profile: "The Arboreal Artisan" },
  { id: 15, name: "Morning Dew Carpentry", tex: "burl", role: "Conceptualization", phil: "Raw", profile: "The Arboreal Artisan" }
];

const THEMES = [
  { id: 'fire_char', name: 'Fire-Char Amber', a: '#ea580c', b: '#f97316', bgLight: '#fff7ed', bgDark: '#0f0a05' },
  { id: 'beach_sun', name: 'Beach Sunlight', a: '#d97706', b: '#f59e0b', bgLight: '#fef3c7', bgDark: '#1a1406' },
  { id: 'ocean_mist', name: 'Ocean Mist', a: '#0891b2', b: '#22d3ee', bgLight: '#ecfeff', bgDark: '#061216' },
  { id: 'indigo_dusk', name: 'Indigo Dusk', a: '#4f46e5', b: '#818cf8', bgLight: '#eef2ff', bgDark: '#05050f' },
  { id: 'forest_moss', name: 'Forest Moss', a: '#15803d', b: '#4ade80', bgLight: '#f0fdf4', bgDark: '#051408' }
];

const INVERSION_MAP = { 'reeded': 'fluted', 'fluted': 'reeded', 'slatted': 'v-ribbed', 'v-ribbed': 'slatted', 'burl': 'burl' };

const PREEXISTING_TEXTURES = {};

// --- AUDIO ENGINE (Web Audio API) ---
class AudioAtmosphere {
  ctx: AudioContext | null;
  masterGain: GainNode | null;
  atmosphereGain: GainNode | null;
  osc: OscillatorNode | null;
  lfo: OscillatorNode | null;
  noiseNode: AudioBufferSourceNode | null;
  isInit: boolean;

  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.atmosphereGain = null;
    this.osc = null;
    this.lfo = null;
    this.noiseNode = null;
    this.isInit = false;
  }

  init() {
    if (this.isInit) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContext();

    // Master Gain
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    this.masterGain.gain.setValueAtTime(1, this.ctx.currentTime);

    // Atmosphere Gain
    this.atmosphereGain = this.ctx.createGain();
    this.atmosphereGain.connect(this.masterGain);
    this.atmosphereGain.gain.setValueAtTime(0, this.ctx.currentTime);

    // 1. Binaural Drone (Sine)
    this.osc = this.ctx.createOscillator();
    this.osc.type = 'sine';
    this.osc.frequency.setValueAtTime(110, this.ctx.currentTime); // A2 (Resonance)
    this.osc.start();

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(0.05, this.ctx.currentTime);
    this.osc.connect(oscGain).connect(this.atmosphereGain);

    // 2. Brown Noise (Rain/Wind Texture)
    const bufferSize = 2 * this.ctx.sampleRate;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + (0.02 * white)) / 1.02;
      lastOut = output[i];
      output[i] *= 3.5;
    }
    
    this.noiseNode = this.ctx.createBufferSource();
    this.noiseNode.buffer = noiseBuffer;
    this.noiseNode.loop = true;
    this.noiseNode.start();
    
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    this.noiseNode.connect(noiseGain).connect(this.atmosphereGain);
    
    this.isInit = true;
  }
  
  setVolume(val) {
    if (!this.ctx || !this.atmosphereGain) return;
    this.atmosphereGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.5);
  }
  
  modulate(phaseValue) {
    // phaseValue 0 to 1 (Inhale -> Exhale)
    if (!this.ctx || !this.osc) return;
    // Pitch shift slightly for breathing effect
    const freq = 110 + (phaseValue * 4);
    this.osc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.1);
  }

  playTick(isHigh = false) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const tickGain = this.ctx.createGain();
    
    // Wood-block like click
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isHigh ? 1000 : 600, this.ctx.currentTime);
    
    tickGain.gain.setValueAtTime(0.3, this.ctx.currentTime); // Louder tick
    tickGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);
    
    osc.connect(tickGain).connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.05);
  }

  suspend() { if (this.ctx) this.ctx.suspend(); }
  resume() { if (this.ctx) this.ctx.resume(); }
}

const audioEngine = new AudioAtmosphere();

// --- VISUAL COMPONENTS ---

const RainOverlay = ({ active, isNightMode }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let raf;

    const setSize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    setSize();
    window.addEventListener('resize', setSize);

    const drops = Array.from({ length: 80 }).map(() => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      l: 15 + Math.random() * 25,
      s: 12 + Math.random() * 8,
      a: Math.random()
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 1.5;

      drops.forEach(r => {
        ctx.beginPath();
        const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.l);
        grad.addColorStop(0, `rgba(${isNightMode ? '255,255,255' : '100,116,139'}, 0)`);
        grad.addColorStop(1, `rgba(${isNightMode ? '255,255,255' : '100,116,139'}, ${0.15 * r.a})`);

        ctx.strokeStyle = grad;
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x, r.y + r.l);
        ctx.stroke();

        r.y += r.s;
        if (r.y > canvas.height) {
          r.y = -r.l;
          r.x = Math.random() * canvas.width;
        }
      });
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { window.removeEventListener('resize', setSize); cancelAnimationFrame(raf); };
  }, [active, isNightMode]);

  return <canvas ref={canvasRef} className={`fixed inset-0 pointer-events-none transition-opacity duration-1000 ${active ? 'opacity-100' : 'opacity-0'}`} style={{ zIndex: 10 }} />;
};

const DustParticles = ({ active, themeColor }) => {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let raf;
    const setSize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    setSize(); window.addEventListener('resize', setSize);

    const particles = Array.from({ length: 40 }).map(() => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (Math.random() - 0.5) * 0.5,
      size: Math.random() * 2
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = themeColor;

      particles.forEach(p => {
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        p.x += p.vx + (active ? 0 : Math.sin(Date.now() / 1000) * 0.2);
        p.y += p.vy + (active ? -0.5 : 0.1);

        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;
      });
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { window.removeEventListener('resize', setSize); cancelAnimationFrame(raf); };
  }, [themeColor, active]);

  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-[11] mix-blend-screen" />;
};

const WaveVisualizer = ({ timer, phaseDuration, color }) => {
  // SVG Wave that mimics the breath
  const points = 30;
  const width = 200;
  const height = 60;

  const pathData = useMemo(() => {
    // This is static here for render reasons, but in a real ref-based animation
    // we would manipulate the path directly. For this level of fidelity,
    // a simple CSS pulsing opacity is better than re-rendering SVG paths 60fps in React state.
    return `M 0 ${height / 2} Q ${width / 2} ${height / 2} ${width} ${height / 2}`;
  }, []);

  // Calculate breath fullness (0 to 1)
  const progress = (timer % phaseDuration) / phaseDuration;
  const scaleY = Math.sin(progress * Math.PI); // 0 -> 1 -> 0

  return (
    <div className="w-[200px] h-[60px] flex items-center justify-center opacity-50">
      <div className="relative w-full h-1 bg-white/10 rounded-full overflow-hidden">
        <div className="absolute top-0 left-0 h-full transition-all duration-75 ease-linear" style={{ width: `${progress * 100}%`, backgroundColor: color, boxShadow: `0 0 10px ${color}` }} />
      </div>
    </div>
  );
};

// --- MAIN APP COMPONENT ---

export default function App() {
  const [user, setUser] = useState(null);
  const [uiVisible, setUiVisible] = useState(true);
  const [isNightMode, setIsNightMode] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [enableAiTextures, setEnableAiTextures] = useState(false);

  // Settings
  const [feedbackMode, setFeedbackMode] = useState('soft');
  const [soundEnabled, setSoundEnabled] = useState(false);

  // App State
  const [loadingTextureId, setLoadingTextureId] = useState(null);
  const [neuralTextures, setNeuralTextures] = useState(PREEXISTING_TEXTURES);
  const [statusMsg, setStatusMsg] = useState(null);
  const [artisanPhil, setArtisanPhil] = useState({});
  const [isJolting, setIsJolting] = useState(false);
  const [isKoanActive, setIsKoanActive] = useState(false);

  const [primaryId, setPrimaryId] = useState(1);
  const [secondaryId, setSecondaryId] = useState(6);
  const [invertedIds, setInvertedIds] = useState(new Set());
  const [themeId, setThemeId] = useState('fire_char');

  const [isActive, setIsActive] = useState(false);
  const [isImmersive, setIsImmersive] = useState(false);
  const [isRaining, setIsRaining] = useState(false);

  // Animation State
  const [bpm, setBpm] = useState(60);
  const [swingAngle, setSwingAngle] = useState(0);
  const [zDepth, setZDepth] = useState(0); // For the infinity loop jump rope effect
  const [isVaultOpen, setIsVaultOpen] = useState(false);
  const [isAgentVaultOpen, setIsAgentVaultOpen] = useState(false);

  const theme = THEMES.find(t => t.id === themeId);
  const primary = AGENTS.find(a => a.id === primaryId);
  const secondary = AGENTS.find(a => a.id === secondaryId);

  useEffect(() => {
    if (!enableAiTextures) return;
    if (primary && !neuralTextures[primary.id] && !loadingTextureId) {
      generateNeuralTexture(primary, "9:16");
    } else if (secondary && !neuralTextures[secondary.id] && !loadingTextureId) {
      generateNeuralTexture(secondary, "16:9");
    }
  }, [primary, secondary, neuralTextures, loadingTextureId, enableAiTextures]);

  const bpmRef = useRef(bpm);
  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => { soundEnabledRef.current = soundEnabled; }, [soundEnabled]);
  const feedbackModeRef = useRef(feedbackMode);
  useEffect(() => { feedbackModeRef.current = feedbackMode; }, [feedbackMode]);

  const lastTickRef = useRef(0);
  const requestRef = useRef();
  const startTimeRef = useRef();

  // --- ACTIONS ---
  const triggerHaptic = useCallback((force = false) => {
    if (feedbackMode === 'haptic' || force) {
      setIsJolting(true);
      setTimeout(() => setIsJolting(false), 150);
      if (window.navigator.vibrate) window.navigator.vibrate(15);
    }
  }, [feedbackMode]);

  const handleWheel = useCallback((e) => {
    const currentIndex = THEMES.findIndex(t => t.id === themeId);
    if (e.deltaY > 0) {
      setThemeId(THEMES[(currentIndex + 1) % THEMES.length].id);
    } else {
      setThemeId(THEMES[(currentIndex - 1 + THEMES.length) % THEMES.length].id);
    }
    triggerHaptic();
  }, [themeId, triggerHaptic]);

  const showToast = (msg) => {
    setStatusMsg(String(msg));
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const toggleAudio = () => {
    if (!soundEnabled) {
      audioEngine.init();
      audioEngine.resume();
      audioEngine.setVolume(0.5);
      setSoundEnabled(true);
      showToast("Atmosphere: On");
    } else {
      audioEngine.setVolume(0);
      setTimeout(() => audioEngine.suspend(), 500);
      setSoundEnabled(false);
      showToast("Atmosphere: Off");
    }
  };

  // --- AI LOGIC ---
  const consultArtisan = async (artisan) => {
    showToast(`Asking ${artisan.name}...`);
    try {
      const response = await fetch("/api/consult-artisan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: artisan.name, phil: artisan.phil }),
      });
      if (!response.ok) {
        throw new Error("HTTP error " + response.status);
      }
      const data = await response.json();
      setArtisanPhil(prev => ({ ...prev, [artisan.id]: data.text }));
      if (data.fallback) {
        showToast(`Advice sourced from woodworker wisdom handbook`);
      }
    } catch (e) {
      console.error(e);
      setArtisanPhil(prev => ({ ...prev, [artisan.id]: "Wisdom is offline." }));
    }
    triggerHaptic();
  };

  const generateNeuralTexture = async (artisan, aspectRatio = "1:1") => {
    if (loadingTextureId) return;
    setLoadingTextureId(artisan.id);

    try {
      const style = invertedIds.has(artisan.id) ? (INVERSION_MAP[artisan.tex] || artisan.tex) : artisan.tex;
      const response = await fetch("/api/generate-texture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          style,
          phil: artisan.phil,
          isNightMode,
          aspectRatio,
        }),
      });

      if (!response.ok) {
        throw new Error("HTTP error " + response.status);
      }

      const data = await response.json();
      if (data.imageUrl) {
        setNeuralTextures(prev => ({ ...prev, [artisan.id]: data.imageUrl }));
        if (data.fallback) {
          showToast(`Quota limited. Loaded premium wood photorealistic texture!`);
        } else {
          showToast(`Neural grain synthesized for ${artisan.name}`);
        }
      } else {
        throw new Error("No image data found in response");
      }
    } catch (e) {
      console.error(e);
      showToast("Neural etching failed.");
    }
    setLoadingTextureId(null);
    triggerHaptic();
  };

  // --- ENGINE ---
  const animate = useCallback((time) => {
    if (!startTimeRef.current) startTimeRef.current = time;
    const elapsed = (time - startTimeRef.current) / 1000;
    
    const currentBpm = bpmRef.current;
    const secPerBeat = 60 / currentBpm;
    
    const currentBeat = Math.floor(elapsed / secPerBeat);
    const breathProgress = Math.cos((elapsed / secPerBeat) * Math.PI);
    
    if (soundEnabledRef.current) {
      audioEngine.modulate(Math.abs(breathProgress));
    }
    
    if (currentBeat >= lastTickRef.current) {
      audioEngine.playTick(currentBeat % 2 === 0);
      lastTickRef.current = currentBeat + 1;
      if (feedbackModeRef.current === 'haptic' && window.navigator.vibrate) {
        window.navigator.vibrate(5);
      }
    }

    setSwingAngle(breathProgress * 25); // Simple 2D swing angle

    requestRef.current = requestAnimationFrame(animate);
  }, []);

  useEffect(() => {
    if (isActive) {
      startTimeRef.current = null;
      lastTickRef.current = 0;
      requestRef.current = requestAnimationFrame(animate);
      audioEngine.init();
      audioEngine.resume();
      if (soundEnabled) {
        audioEngine.setVolume(0.5);
      } else {
        audioEngine.setVolume(0);
      }
    } else {
      cancelAnimationFrame(requestRef.current);
      setSwingAngle(0);
      if (soundEnabled) {
        audioEngine.setVolume(0.1); // Idle volume
      } else {
        audioEngine.setVolume(0);
      }
    }
    return () => cancelAnimationFrame(requestRef.current);
  }, [isActive, soundEnabled, animate]);

  // Keyboard shortcut
  useEffect(() => {
    const handleKey = (e) => {
      if (e.code === 'Space') {
        setIsActive(p => !p);
        triggerHaptic(true);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [triggerHaptic]);


  // --- HELPERS ---
  const getStyle = (art) => {
    if (!art) return 'none';
    return invertedIds.has(art.id) ? (INVERSION_MAP[art.tex] || art.tex) : art.tex;
  };

  const getSlotBtn = (act) => `relative flex items-center justify-center gap-4 w-12 h-12 rounded-xl transition-all duration-300 ease-out border ${act ? 'bg-[var(--v-primary)] text-white border-transparent shadow-[0_0_20px_var(--v-primary)]' : (isNightMode ? 'bg-white/5 text-white/40 border-white/5 hover:text-white hover:bg-white/10' : 'bg-black/5 text-[#2D3B45]/60 border-black/5 hover:text-[#2D3B45] hover:bg-black/10')}`;

  return (
    <div className={`h-screen flex flex-col overflow-hidden transition-colors duration-1000 ${isJolting ? 'translate-y-0.5' : ''}`}
      style={{
        backgroundColor: isNightMode ? theme?.bgDark : theme?.bgLight,
        '--v-primary': theme?.a || '#d97706',
        '--v-secondary': theme?.b || '#f59e0b',
        '--glimmer-pos': `${50 + (swingAngle * 0.9)}%`
      }}>

      {/* GLOBAL STYLES & FONTS */}
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,700&family=EB+Garamond:ital,wght@0,400;0,600;1,400&family=Noto+Serif+JP:wght@900&display=swap" rel="stylesheet" />
      <style>
        {`
          .bg-shoji-grid {
            background-image: linear-gradient(90deg, rgba(128, 128, 128, 0.05) 1px, transparent 1px), linear-gradient(0deg, rgba(128, 128, 128, 0.05) 1px, transparent 1px);
            background-size: 80px 120px;
          }

          .bg-wood-pattern {
            background-image: url("data:image/svg+xml,%3Csvg width='20' height='20' viewBox='0 0 20 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1h2v2H1V1zm4 4h2v2H5V5zm4 4h2v2H9V9zm4 4h2v2h-2v-2z' fill='%239C92AC' fill-opacity='0.05' fill-rule='evenodd'/%3E%3C/svg%3E");
          }

          .tex-reeded {
            background: linear-gradient(90deg, transparent 40%, rgba(255, 255, 255, 0.4) 45%, var(--v-primary) 50%, rgba(255, 255, 255, 0.4) 55%, transparent 60%), repeating-linear-gradient(90deg, #d4a373 0%, #faedcd 25%, #d4a373 50%, #8b5e3c 75%, #d4a373 100%);
            background-size: 250% 100%, 40px 100%;
            background-blend-mode: soft-light, normal;
          }

          .tex-fluted {
            background: linear-gradient(90deg, transparent 30%, var(--v-primary) 50%, transparent 70%), repeating-linear-gradient(90deg, #a68a64 0%, #d4a373 30%, #fef3c7 50%, #d4a373 70%, #a68a64 100%);
            background-size: 200% 100%, 60px 100%;
            background-blend-mode: overlay, normal;
          }

          .tex-slatted {
            background: repeating-linear-gradient(90deg, transparent 0, transparent 25px, var(--v-primary) 25px, var(--v-primary) 35px), repeating-linear-gradient(90deg, #d4a373 0, #d4a373 25px, #000 25px, #000 35px);
            background-blend-mode: screen;
          }

          .tex-burl {
            background-color: #d4a373;
            background-image: radial-gradient(circle at 20% 30%, #8b5e3c 10%, transparent 20%), radial-gradient(circle at 70% 60%, var(--v-primary) 15%, transparent 45%);
            filter: contrast(110%);
          }

          .tex-v-ribbed {
            background: linear-gradient(90deg, rgba(0,0,0,0.6) 0%, transparent 40%, var(--v-primary) 50%, transparent 60%, rgba(0,0,0,0.6) 100%), repeating-linear-gradient(90deg, #4e342e 0%, #8d6e63 45%, #d7ccc8 50%, #8d6e63 55%, #4e342e 100%);
            background-size: 200% 100%, 50px 100%;
            background-blend-mode: multiply, normal;
          }

          @keyframes knight-tour-a {
            0% { transform: translate(0%, 0%); }
            12.5% { transform: translate(4%, 8%); }
            25% { transform: translate(10%, 4%); }
            37.5% { transform: translate(8%, -4%); }
            50% { transform: translate(4%, -10%); }
            62.5% { transform: translate(0%, -8%); }
            75% { transform: translate(-8%, 0%); }
            87.5% { transform: translate(-4%, 8%); }
            100% { transform: translate(0%, 0%); }
          }
          @keyframes knight-tour-b {
            0% { transform: translate(0%, 0%); }
            12.5% { transform: translate(-8%, 4%); }
            25% { transform: translate(-4%, 10%); }
            37.5% { transform: translate(4%, 8%); }
            50% { transform: translate(10%, 4%); }
            62.5% { transform: translate(8%, 0%); }
            75% { transform: translate(0%, -8%); }
            87.5% { transform: translate(-8%, -4%); }
            100% { transform: translate(0%, 0%); }
          }
          .animate-knight-a { animation: knight-tour-a 40s infinite ease-in-out; }
          .animate-knight-b { animation: knight-tour-b 50s infinite ease-in-out reverse; }
        `}
      </style>

      {/* AMBIENT LAYERS */}
      <RainOverlay active={isRaining} isNightMode={isNightMode} />
      <DustParticles active={isActive} themeColor={theme?.a} />

      <div className={`fixed inset-0 pointer-events-none opacity-40 z-0`}>
        <div className={`absolute inset-0 bg-shoji-grid mask-image-gradient`}></div>
        <div className="absolute inset-0 bg-wood-pattern opacity-50"></div>
        {/* Tatami Perspective Floor */}
        <div className="absolute bottom-0 w-full h-1/2 bg-gradient-to-t from-amber-900/40 to-transparent" style={{ transform: 'perspective(1000px) rotateX(60deg)', transformOrigin: 'bottom' }}></div>
      </div>

      {/* HEADER */}
      <header className={`p-6 sm:p-8 flex justify-between items-start transition-all duration-1000 z-50 ${isImmersive ? '-translate-y-20 opacity-0' : 'translate-y-0 opacity-100'}`}>
        <div className="flex items-center gap-6 p-2 rounded-2xl backdrop-blur-sm">
          <div className="hidden sm:block">
            <h1 className={`text-xl font-serif font-black tracking-tighter ${isNightMode ? 'text-white' : 'text-slate-900'}`}>The Carpenter's Metronome</h1>
            <p className="text-[9px] uppercase tracking-[0.4em] font-bold opacity-70" style={{ color: theme?.a }}>Educational Wood & Rhythm Studio</p>
          </div>
        </div>

        <div className="flex gap-2">
          {/* Settings button moved to footer */}
        </div>
      </header>

      {/* MAIN STAGE */}
      <main className="flex-1 relative flex flex-col items-center justify-center perspective-1000">

        {/* SETTINGS TRAY */}
        {showSettings && (
          <div className="absolute top-0 right-8 z-[60] w-64 bg-white/10 backdrop-blur-md border border-white/10 p-4 rounded-2xl shadow-2xl animate-in fade-in slide-in-from-top-4">
            <h3 className="text-xs font-bold uppercase tracking-widest mb-4 text-white/50">Atelier Config</h3>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs text-white">Tempo</span>
                  <span className="text-xs text-amber-500 font-mono">{bpm} BPM</span>
                </div>
                <input 
                  type="range" 
                  min="30" 
                  max="240" 
                  value={bpm} 
                  onChange={(e) => setBpm(Number(e.target.value))} 
                  className="w-full accent-amber-500" 
                />
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-white">Atmosphere Audio</span>
                <button onClick={toggleAudio} className={`p-2 rounded-lg ${soundEnabled ? 'bg-green-500 text-white' : 'bg-white/10 text-white/50'}`}>
                  {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                </button>
              </div>

              {/* AI Texture Control */}
              <div className="pt-2 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <div className="flex flex-col">
                    <span className="text-xs font-medium text-white">AI Real-time Textures</span>
                    <span className="text-[9px] text-white/40">Calls Gemini (consumes credits)</span>
                  </div>
                  <button 
                    onClick={() => {
                      setEnableAiTextures(!enableAiTextures);
                      showToast(!enableAiTextures ? "Auto AI Grain: Enabled" : "Auto AI Grain: Disabled");
                    }} 
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${enableAiTextures ? 'bg-amber-500 text-black' : 'bg-white/10 text-white/50'}`}
                  >
                    {enableAiTextures ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-[9px] font-bold text-white/40 uppercase tracking-wider">Manual Synthesis</span>
                  
                  {primary && (
                    <button 
                      onClick={() => generateNeuralTexture(primary, "9:16")}
                      disabled={!!loadingTextureId}
                      className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-500 text-xs hover:bg-amber-500/25 active:scale-95 transition-all disabled:opacity-50"
                    >
                      <div className="flex items-center gap-1.5 font-mono">
                        {loadingTextureId === primary.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        <span>{primary.name.length > 14 ? `${primary.name.substring(0, 12)}...` : primary.name}</span>
                      </div>
                      <span className="text-[9px] uppercase tracking-wider font-bold">9:16</span>
                    </button>
                  )}

                  {secondary && (
                    <button 
                      onClick={() => generateNeuralTexture(secondary, "16:9")}
                      disabled={!!loadingTextureId}
                      className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-500 text-xs hover:bg-amber-500/25 active:scale-95 transition-all disabled:opacity-50"
                    >
                      <div className="flex items-center gap-1.5 font-mono">
                        {loadingTextureId === secondary.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        <span>{secondary.name.length > 14 ? `${secondary.name.substring(0, 12)}...` : secondary.name}</span>
                      </div>
                      <span className="text-[9px] uppercase tracking-wider font-bold">16:9</span>
                    </button>
                  )}

                  {/* Clear button if any neuralTextures are active */}
                  {Object.keys(neuralTextures).length > 0 && (
                    <button 
                      onClick={() => {
                        setNeuralTextures({});
                        showToast("Cleared AI textures. Reverted to CSS shaders.");
                      }}
                      className="w-full mt-1 py-1 text-center text-[10px] text-white/40 hover:text-red-400 font-bold uppercase tracking-wider transition-all"
                    >
                      Remove AI Textures
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PENDULUM (Metronome Light - Stationary Base) */}
        <div className="absolute bottom-12 sm:bottom-16 z-40 flex flex-col items-center group pointer-events-auto cursor-ns-resize" onWheel={handleWheel} title="Scroll to cycle themes">
          {/* Metronome Rod */}
          <div className={`w-[2px] h-[45vh] origin-bottom transition-transform duration-75 ease-linear rounded-full ${isNightMode ? 'bg-white/40' : 'bg-slate-800/40'}`} style={{ transform: `rotate(${swingAngle}deg)` }}>
            {/* Sliding Weight (Metronome Detail) */}
            <div className={`absolute bottom-1/2 -left-1.5 w-3 h-4 rounded-sm ${isNightMode ? 'bg-zinc-600' : 'bg-zinc-400'}`}></div>
            
            {/* Glowing Bob (The Light) */}
            <div className="absolute top-0 -left-4 w-8 h-8 rounded-full shadow-2xl transition-all duration-300 flex items-center justify-center" style={{ backgroundColor: theme?.a, boxShadow: `0 0 50px 15px ${theme?.a}90, 0 0 90px 30px ${theme?.b}50` }}>
              {/* Core Glow */}
              <div className="w-2 h-2 rounded-full bg-white shadow-[0_0_10px_white]"></div>
            </div>
          </div>
        </div>

        {/* WOOD BLOCKS (3D Dual Pillars) */}
        <div className="absolute inset-0 flex flex-col sm:flex-row items-center justify-center gap-12 sm:gap-24 pointer-events-none z-30 transition-transform duration-1000" style={{ transform: isImmersive ? 'scale(1.05)' : 'scale(1)' }}>

          {/* PRIMARY BLOCK (Foundation Pillar) */}
          {primary && (
            <div 
              onClick={() => setIsAgentVaultOpen(true)}
              className={`relative w-40 h-[60vh] sm:w-56 sm:h-[70vh] transition-all duration-1000 ease-out group/block pointer-events-auto cursor-pointer`} 
              style={{ transform: `perspective(1200px) rotateX(4deg) rotateY(${swingAngle * 0.1}deg) rotateZ(-2deg) translateZ(${isActive ? 30 : 0}px) translateY(${isActive ? -10 : 0}px)`, filter: `brightness(${1 + (swingAngle / 100)}) drop-shadow(${swingAngle * 1.5}px 20px 30px rgba(0,0,0,0.4))` }}
            >
              <div className={`absolute inset-0 rounded-2xl overflow-hidden border-4 transition-all duration-500 group-hover/block:border-amber-500/50 group-hover/block:shadow-[0_0_30px_rgba(217,119,6,0.3)] ${isNightMode ? 'border-white/10' : 'border-white/40'}`}>
                {/* Texture */}
                <div className={`absolute -inset-[25%] z-0 bg-cover bg-center transition-all duration-700 group-hover/block:scale-105 ${isImmersive ? 'animate-knight-a' : 'group-hover/block:animate-knight-a'}`} style={{ backgroundImage: neuralTextures[primary.id] ? `url(${neuralTextures[primary.id]})` : 'none', filter: (invertedIds.has(primary.id) && primary.tex !== 'burl') ? 'invert(1)' : 'none' }}>
                  {!neuralTextures[primary.id] && <div className={`absolute inset-0 tex-${getStyle(primary)}`}></div>}
                </div>
                {/* Overlapping Magical Reveal */}
                {neuralTextures[primary.id] && (
                  <div className={`absolute -inset-[25%] z-0 bg-cover bg-center mix-blend-overlay transition-opacity duration-700 ${isImmersive ? 'opacity-50 animate-knight-b' : 'opacity-0 group-hover/block:opacity-50 group-hover/block:animate-knight-b'}`} style={{ backgroundImage: `url(${neuralTextures[primary.id]})`, filter: (invertedIds.has(primary.id) && primary.tex !== 'burl') ? 'invert(1)' : 'none' }}></div>
                )}
                {/* Hover Sheen */}
                <div className="absolute inset-0 z-10 bg-gradient-to-tr from-amber-500/0 via-amber-500/0 to-amber-500/0 opacity-0 group-hover/block:opacity-20 group-hover/block:from-amber-500/20 group-hover/block:via-transparent group-hover/block:to-transparent transition-all duration-700 mix-blend-overlay"></div>
                {/* Sheen */}
                <div className="absolute inset-0 z-10 bg-gradient-to-b from-transparent to-black/60 mix-blend-multiply"></div>
                <div className="absolute inset-0 z-20 mix-blend-overlay opacity-60 transition-transform duration-75" style={{ background: `radial-gradient(circle at ${50 + swingAngle * 2}% 20%, rgba(255,255,255,0.8) 0%, transparent 60%)` }}></div>
                
                {/* Hover Prompt */}
                <div className="absolute inset-0 z-30 flex items-center justify-center opacity-0 group-hover/block:opacity-100 transition-opacity duration-500 bg-black/40 backdrop-blur-sm">
                  <div className="text-center px-4">
                    <Hammer className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                    <p className="text-white font-serif font-bold text-sm tracking-widest uppercase">Explore Artisans</p>
                    <p className="text-white/70 text-xs mt-1">{primary.name}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECONDARY BLOCK (Surface Plaque) */}
          {secondary && (
            <div 
              onClick={() => setIsAgentVaultOpen(true)}
              className={`relative w-64 h-40 sm:w-96 sm:h-56 transition-all duration-1000 ease-out sm:mt-32 group/block pointer-events-auto cursor-pointer`} 
              style={{ transform: `perspective(1200px) rotateX(6deg) rotateY(${swingAngle * 0.15}deg) rotateZ(3deg) translateZ(${isActive ? 15 : 0}px) translateY(${isActive ? -5 : 0}px)`, filter: `brightness(${1 - (swingAngle / 100)}) drop-shadow(${swingAngle * 1.2}px 15px 25px rgba(0,0,0,0.3))` }}
            >
              <div className={`absolute inset-0 rounded-2xl overflow-hidden border-4 transition-all duration-500 group-hover/block:border-amber-500/50 group-hover/block:shadow-[0_0_30px_rgba(217,119,6,0.3)] ${isNightMode ? 'border-white/10' : 'border-white/40'}`}>
                {/* Texture */}
                <div className={`absolute -inset-[25%] z-0 bg-cover bg-center transition-all duration-700 group-hover/block:scale-105 ${isImmersive ? 'animate-knight-a' : 'group-hover/block:animate-knight-a'}`} style={{ backgroundImage: neuralTextures[secondary.id] ? `url(${neuralTextures[secondary.id]})` : 'none', filter: (invertedIds.has(secondary.id) && secondary.tex !== 'burl') ? 'invert(1)' : 'none' }}>
                  {!neuralTextures[secondary.id] && <div className={`absolute inset-0 tex-${getStyle(secondary)}`}></div>}
                </div>
                {/* Overlapping Magical Reveal */}
                {neuralTextures[secondary.id] && (
                  <div className={`absolute -inset-[25%] z-0 bg-cover bg-center mix-blend-overlay transition-opacity duration-700 ${isImmersive ? 'opacity-50 animate-knight-b' : 'opacity-0 group-hover/block:opacity-50 group-hover/block:animate-knight-b'}`} style={{ backgroundImage: `url(${neuralTextures[secondary.id]})`, filter: (invertedIds.has(secondary.id) && secondary.tex !== 'burl') ? 'invert(1)' : 'none' }}></div>
                )}
                {/* Hover Sheen */}
                <div className="absolute inset-0 z-10 bg-gradient-to-tr from-amber-500/0 via-amber-500/0 to-amber-500/0 opacity-0 group-hover/block:opacity-20 group-hover/block:from-amber-500/20 group-hover/block:via-transparent group-hover/block:to-transparent transition-all duration-700 mix-blend-overlay"></div>
                {/* Sheen */}
                <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/50 to-transparent mix-blend-multiply"></div>
                <div className="absolute inset-0 z-20 mix-blend-overlay opacity-50 transition-transform duration-75" style={{ background: `radial-gradient(circle at ${50 + swingAngle * 1.5}% 10%, rgba(255,255,255,0.6) 0%, transparent 70%)` }}></div>
                
                {/* Hover Prompt */}
                <div className="absolute inset-0 z-30 flex items-center justify-center opacity-0 group-hover/block:opacity-100 transition-opacity duration-500 bg-black/40 backdrop-blur-sm">
                  <div className="text-center px-4">
                    <Hammer className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                    <p className="text-white font-serif font-bold text-sm tracking-widest uppercase">Explore Artisans</p>
                    <p className="text-white/70 text-xs mt-1">{secondary.name}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

      </main>

      {/* FOOTER CONTROLS */}
      <footer className={`relative z-50 p-6 transition-all duration-700 ease-out ${isImmersive ? 'translate-y-full opacity-0' : 'translate-y-0 opacity-100'}`}>
        <div className={`max-w-4xl mx-auto rounded-[2.5rem] p-4 sm:p-5 flex flex-col md:flex-row items-center gap-6 shadow-2xl border backdrop-blur-2xl ${isNightMode ? 'bg-[#0f0f0f]/80 border-white/10' : 'bg-white/80 border-slate-200'}`}>

          {/* Left Tools */}
          <div className="flex gap-3">
            <button onClick={() => setIsNightMode(!isNightMode)} className={getSlotBtn(false)}>
              {isNightMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button onClick={() => setIsRaining(!isRaining)} className={getSlotBtn(isRaining)}>
              <CloudRain size={18} />
            </button>
            <button onClick={() => setFeedbackMode(p => p === 'soft' ? 'haptic' : 'soft')} className={getSlotBtn(feedbackMode === 'haptic')}>
              <Vibrate size={18} />
            </button>
          </div>

          {/* Center Action: Light Switch */}
          <div className="flex-1 flex justify-center">
            <div 
              onClick={() => { setIsActive(!isActive); triggerHaptic(true); }}
              className={`relative w-16 h-24 rounded-2xl cursor-pointer transition-all duration-500 shadow-[inset_0_0_20px_rgba(0,0,0,0.5)] flex flex-col items-center p-2 border-y-4 ${isActive ? 'bg-amber-950 border-t-amber-900 border-b-amber-700' : 'bg-zinc-900 border-t-zinc-800 border-b-zinc-950'}`}
              title={isActive ? "Turn Off" : "Turn On"}
            >
              <div className={`w-full h-10 rounded-xl shadow-[0_5px_15px_rgba(0,0,0,0.5)] transform transition-all duration-300 ${isActive ? 'translate-y-10 bg-gradient-to-b from-amber-400 to-amber-600' : 'translate-y-0 bg-gradient-to-b from-zinc-600 to-zinc-800'}`} />
            </div>
          </div>

          {/* Right Tools */}
          <div className="flex gap-3">
            <button onClick={() => setIsAgentVaultOpen(true)} className={getSlotBtn(isAgentVaultOpen)}>
              <Hammer size={18} />
            </button>
            <button onClick={() => setShowSettings(!showSettings)} className={getSlotBtn(showSettings)}>
              <Settings size={18} />
            </button>
            <button onClick={() => setIsImmersive(true)} className={getSlotBtn(false)}>
              <Maximize2 size={18} />
            </button>
            <button onClick={() => setIsVaultOpen(true)} className={getSlotBtn(false)}>
              <span className="w-3 h-3 rounded-full" style={{ background: theme?.a }}></span>
              <span className="w-3 h-3 rounded-full -ml-4 mix-blend-screen" style={{ background: theme?.b }}></span>
            </button>
          </div>
        </div>
      </footer>

      {/* AGENT VAULT MODAL */}
      {isAgentVaultOpen && (
        <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex flex-col p-8 sm:p-20 animate-in fade-in duration-300 overflow-y-auto">
          <div className="max-w-6xl mx-auto w-full">
            <div className="flex justify-between items-center mb-12">
              <h2 className="text-4xl sm:text-6xl font-serif font-black text-white tracking-tighter">Artisanal Agents</h2>
              <button onClick={() => setIsAgentVaultOpen(false)} className="px-8 py-3 rounded-full border border-white/20 text-white hover:bg-white/10 transition-all">Close</button>
            </div>
            
            {['The Mindful Maker', 'The Joyful Joiner', 'The Arboreal Artisan'].map(profile => (
              <div key={profile} className="mb-12">
                <h3 className="text-2xl font-serif italic text-amber-500 mb-6">{profile}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {AGENTS.filter(a => a.profile === profile).map(agent => (
                    <div key={agent.id} className="group relative p-6 rounded-3xl border border-white/10 bg-white/5 hover:bg-white/10 transition-all cursor-pointer"
                         onClick={() => {
                           setSecondaryId(primaryId);
                           setPrimaryId(agent.id);
                           setIsAgentVaultOpen(false);
                           showToast(`${agent.name} assigned to Primary`);
                         }}>
                      <div className="flex justify-between items-start mb-4">
                        <h4 className="text-lg font-bold text-white">{agent.name}</h4>
                        <span className="text-xs px-2 py-1 rounded bg-black/50 text-white/70">{agent.tex}</span>
                      </div>
                      <p className="text-sm text-white/60 mb-2">{agent.role}</p>
                      <p className="text-xs text-amber-400/80 uppercase tracking-widest">{agent.phil}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* THEME VAULT MODAL */}
      {isVaultOpen && (
        <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex flex-col p-8 sm:p-20 animate-in fade-in duration-300">
          <div className="max-w-5xl mx-auto w-full">
            <div className="flex justify-between items-center mb-12">
              <h2 className="text-4xl sm:text-6xl font-serif font-black text-white tracking-tighter">Timber Vault</h2>
              <button onClick={() => setIsVaultOpen(false)} className="px-8 py-3 rounded-full border border-white/20 text-white hover:bg-white/10 transition-all">Close</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {THEMES.map(th => (
                <div key={th.id} onClick={() => { setThemeId(th.id); setIsVaultOpen(false); }} className="group relative h-40 rounded-3xl border border-white/10 overflow-hidden cursor-pointer transition-all hover:scale-[1.02]">
                  <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent group-hover:opacity-100 transition-opacity"></div>
                  <div className="absolute inset-0 flex items-center justify-center gap-4">
                    <div className="w-16 h-16 rounded-full blur-xl opacity-60" style={{ background: th.a }}></div>
                    <div className="w-16 h-16 rounded-full blur-xl opacity-60" style={{ background: th.b }}></div>
                  </div>
                  <div className="absolute bottom-6 left-6">
                    <h3 className="text-xl font-bold text-white font-serif italic">{th.name}</h3>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* IMMERSIVE EXIT CLICK AREA */}
      {isImmersive && (
        <div className="fixed top-0 left-0 w-full h-32 z-[55] cursor-pointer" onClick={() => setIsImmersive(false)} onMouseEnter={() => showToast("Click top area to exit")} />
      )}

      {/* TOAST */}
      {statusMsg && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-[70] px-6 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-white text-xs font-bold uppercase tracking-widest animate-in fade-in slide-in-from-top-2">
          {statusMsg}
        </div>
      )}
    </div>
  );
}
