import React, { useEffect, useState } from 'react';

interface Props {
  onComplete: () => void;
}

const OpeningSplash: React.FC<Props> = ({ onComplete }) => {
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsExiting(true), 1800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isExiting) {
      const timer = setTimeout(onComplete, 800);
      return () => clearTimeout(timer);
    }
  }, [isExiting, onComplete]);

  return (
    <div
      className={`splash-root fixed inset-0 z-[9999] flex flex-col items-center justify-center transition-all duration-1000 ease-in-out ${
        isExiting ? 'pointer-events-none scale-110 opacity-0' : 'scale-100 opacity-100'
      }`}
    >
      <div className="relative z-10 flex h-screen w-full flex-col items-center justify-center">
        <div className={`splash-box ${isExiting ? 'splash-exit' : ''}`}>
          <div className="box-flap box-flap-left" />
          <div className="box-flap box-flap-right" />
          <div className="box-face box-face-front" />
          <div className="box-face box-face-top" />
          <div className="box-face box-face-side" />
          <div className="box-label">CapyWaveB</div>
        </div>
        <p className="mt-6 text-xs uppercase tracking-[0.4em] text-amber-900/60">
          preparando o corte
        </p>
      </div>
    </div>
  );
};

export default OpeningSplash;
