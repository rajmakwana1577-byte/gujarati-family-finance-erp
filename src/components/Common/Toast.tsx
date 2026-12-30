import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;

  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
            {t.type === 'success' && <CheckCircle2 size={18} color="var(--emerald)" />}
            {t.type === 'error' && <AlertCircle size={18} color="var(--rose)" />}
            {t.type === 'info' && <Info size={18} color="var(--blue)" />}
            <span style={{ wordBreak: 'break-word' }}>{t.message}</span>
          </div>
          <button
            type="button"
            className="icon-btn-sm"
            onClick={() => dismissToast(t.id)}
            aria-label="બંધ કરો"
            style={{ border: 'none', background: 'transparent' }}
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
};
