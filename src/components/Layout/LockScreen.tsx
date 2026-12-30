import React, { useState } from 'react';
import { Lock, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { hashPin } from '../../utils/format';
import { BrandLogo } from './BrandLogo';

export const LockScreen: React.FC = () => {
  const { settings, unlockApp } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('કૃપા કરીને PIN દાખલ કરો.');
      return;
    }
    const hashed = await hashPin(pin.trim());
    if (hashed === settings.appLockPinHash) {
      setError('');
      setPin('');
      unlockApp();
    } else {
      setError('ખોટો PIN. ફરીથી પ્રયાસ કરો.');
    }
  };

  return (
    <div className="lock-screen">
      <div className="lock-card">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
          <BrandLogo size={60} />
        </div>
        <h2 style={{ margin: '0 0 4px', fontSize: 19, color: '#F8FAFC' }}>{settings.appName}</h2>
        <p style={{ margin: '0 0 20px', fontSize: 12.5, color: '#94A3B8' }}>
          {settings.familyName ? `${settings.familyName} • ` : ''}
          લોકલ એપ લોક
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            type="password"
            inputMode="numeric"
            maxLength={8}
            className="input"
            placeholder="PIN દાખલ કરો"
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              setError('');
            }}
            style={{ textAlign: 'center', fontSize: 20, letterSpacing: '0.35em' }}
            autoFocus
          />
          {error && <div className="form-error">{error}</div>}
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
            <Lock size={16} /> અનલોક કરો
          </button>
        </form>

        <div
          style={{
            marginTop: 18,
            padding: 10,
            borderRadius: 10,
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            fontSize: 11.5,
            color: '#FCD34D',
            textAlign: 'left',
            display: 'flex',
            gap: 8,
            lineHeight: 1.45,
          }}
        >
          <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            નોંધ: આ માત્ર આ બ્રાઉઝર પૂરતો સ્થાનિક પ્રાઇવસી લોક છે. તે ઉપકરણ-સ્તરના એન્ક્રિપ્શનનું વિકલ્પ નથી.
          </span>
        </div>
      </div>
    </div>
  );
};
