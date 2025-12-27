
import React, { useState, useEffect, useRef } from 'react';
import ThreeScene, { ThreeSceneRef } from './components/ThreeScene';
import { handTrackingService } from './services/HandTrackingService';

const App: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [uiHidden, setUiHidden] = useState(false);
  const [handDetected, setHandDetected] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const sceneRef = useRef<ThreeSceneRef>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Listen for 'H' to toggle UI
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h') {
        setUiHidden(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Initialize CV
    const setupCV = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await handTrackingService.initialize(videoRef.current);
          
          // Detection loop
          const detectLoop = () => {
            const result = handTrackingService.detect();
            if (result && result.detected) {
              setHandDetected(true);
              const palm = result.landmarks[9]; // Landmark 9 is palm center
              if (sceneRef.current) {
                sceneRef.current.updateRotation(palm.x, palm.y);
              }
            } else {
              setHandDetected(false);
            }
            requestAnimationFrame(detectLoop);
          };
          detectLoop();
        }
      } catch (err) {
        console.error("Camera access or CV initialization failed:", err);
      }
    };

    setupCV();

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && sceneRef.current) {
      const url = URL.createObjectURL(file);
      sceneRef.current.addMemory(url);
    }
  };

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden select-none">
      {/* Three.js Background */}
      <ThreeScene ref={sceneRef} onLoad={() => setTimeout(() => setLoading(false), 1500)} />

      {/* Loading Overlay */}
      <div className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-black transition-opacity duration-1000 ${loading ? 'opacity-100' : 'loader-fade-out'}`}>
        <div className="spinner mb-6"></div>
        <p className="tracking-[0.3em] text-[#d4af37] text-sm font-light">LOADING HOLIDAY MAGIC</p>
      </div>

      {/* UI Overlay */}
      <div className={`relative z-10 w-full h-full flex flex-col items-center justify-between py-12 transition-opacity duration-500 ${uiHidden ? 'ui-hidden' : 'opacity-100'}`}>
        {/* Header */}
        <div className="text-center">
          <h1 className="text-5xl md:text-7xl font-bold bg-gradient-to-b from-white to-[#d4af37] bg-clip-text text-transparent drop-shadow-[0_0_15px_rgba(252,238,167,0.5)]">
            Merry Christmas
          </h1>
          <p className="mt-4 text-[#fceea7] opacity-60 italic font-serif">A journey through light and memories</p>
        </div>

        {/* Controls */}
        <div className="flex flex-col items-center space-y-6">
          <div className="upload-wrapper">
            <input 
              type="file" 
              accept="image/*" 
              className="hidden" 
              ref={fileInputRef} 
              onChange={handleFileUpload}
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="glass px-10 py-4 text-[#d4af37] border border-[#d4af37] rounded-full tracking-widest hover:bg-[#d4af37] hover:text-black transition-all duration-300 font-serif text-lg"
            >
              ADD MEMORIES
            </button>
          </div>
          
          <div className="flex flex-col items-center space-y-1">
             <p className="text-[#fceea7] text-xs opacity-40 uppercase tracking-widest">
              Press 'H' to Hide Controls
            </p>
            <div className="flex items-center space-y-1">
              <span className={`w-2 h-2 rounded-full mr-2 ${handDetected ? 'bg-green-400 animate-pulse' : 'bg-red-400 opacity-30'}`}></span>
              <p className="text-[#fceea7] text-[10px] opacity-40 uppercase tracking-widest">
                {handDetected ? 'CV Tracking Active' : 'Wave your hand to interact'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Hidden CV Video Source */}
      <div className="fixed bottom-4 right-4 opacity-0 pointer-events-none w-40 h-30 bg-black rounded-lg overflow-hidden border border-[#d4af37]/20">
        <video 
          ref={videoRef} 
          autoPlay 
          playsInline 
          muted 
          className="w-full h-full object-cover scale-x-[-1]"
        />
      </div>

      {/* Custom Mouse Glow (Aesthetic) */}
      <div 
        className="fixed pointer-events-none w-[600px] h-[600px] rounded-full bg-[#d4af37] opacity-[0.03] blur-[120px]" 
        style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
      />
    </div>
  );
};

export default App;
