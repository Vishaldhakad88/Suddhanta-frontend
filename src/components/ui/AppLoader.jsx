import { useEffect, useState } from 'react';
export function AppLoader({ onDone, minDurationMs = 950 }) {
    const [fading, setFading] = useState(false);
    const [visible, setVisible] = useState(true);
    useEffect(() => {
        const fadeTimer = setTimeout(() => {
            setFading(true);
        }, minDurationMs);
        const hideTimer = setTimeout(() => {
            setVisible(false);
            onDone?.();
        }, minDurationMs + 320);
        return () => {
            clearTimeout(fadeTimer);
            clearTimeout(hideTimer);
        };
    }, [minDurationMs, onDone]);
    if (!visible)
        return null;
    return (<div aria-label="Loading Suddhanta Dairy" className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#134E2A] px-6 text-white transition-opacity duration-300 ${fading ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
      <div className="relative flex flex-col items-center">
        <div className="relative flex h-24 w-24 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-3xl bg-[#F5B82E]/25"/>
          <div className="relative flex h-28 w-36 items-center justify-center overflow-hidden rounded-3xl border-2 border-[#F5B82E]/70 bg-white p-2.5 shadow-2xl">
            <img src="/logo.png" alt="Suddhanta Dairy" className="h-full w-full object-contain"/>
          </div>
        </div>

        <p className="mt-4 text-xs font-medium text-emerald-100/90">
          सुधांता - जहां शुद्धता है पहचान
        </p>

        <div className="mt-7 h-1.5 w-44 overflow-hidden rounded-full bg-white/15">
          <div className="h-full w-1/2 animate-[loaderSlide_1s_ease-in-out_infinite] rounded-full bg-[#F5B82E]"/>
        </div>
      </div>

      <p className="absolute bottom-8 text-[11px] font-medium text-emerald-100/80">
        Farm Fresh • Lab Tested • Daily Delivery
      </p>
    </div>);
}
