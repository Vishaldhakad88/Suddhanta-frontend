import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { removeToast } from '../../store/uiSlice';
export function ToastContainer() {
    const toasts = useAppSelector((s) => s.ui.toasts);
    const dispatch = useAppDispatch();
    const timerMapRef = useRef(new Map());
    useEffect(() => {
        const activeIds = new Set(toasts.map((t) => t.id));
        for (const [id, timer] of timerMapRef.current.entries()) {
            if (!activeIds.has(id)) {
                clearTimeout(timer);
                timerMapRef.current.delete(id);
            }
        }
        for (const t of toasts) {
            if (!timerMapRef.current.has(t.id)) {
                const timer = setTimeout(() => {
                    timerMapRef.current.delete(t.id);
                    dispatch(removeToast(t.id));
                }, 4500);
                timerMapRef.current.set(t.id, timer);
            }
        }
    }, [toasts, dispatch]);
    useEffect(() => () => {
        for (const timer of timerMapRef.current.values())
            clearTimeout(timer);
        timerMapRef.current.clear();
    }, []);
    if (!toasts.length)
        return null;
    return (<div className="fixed right-4 top-4 z-[90] flex w-full max-w-sm flex-col gap-2 px-2 sm:px-0">
      {toasts.map((t) => (<div key={t.id} className={`flex items-start gap-3 rounded-lg border p-3.5 shadow-lg ${t.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : t.type === 'error'
                    ? 'border-red-200 bg-red-50 text-red-900'
                    : t.type === 'warning'
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : 'border-emerald-200 bg-white text-[#1F2937]'}`}>
          {t.type === 'success' ? (<CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"/>) : t.type === 'error' ? (<AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600"/>) : (<Info className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]"/>)}
          <p className="flex-1 text-sm font-medium">{t.message}</p>
          <button onClick={() => dispatch(removeToast(t.id))} className="rounded p-0.5 text-slate-400 hover:text-slate-700">
            <X className="h-4 w-4"/>
          </button>
        </div>))}
    </div>);
}
