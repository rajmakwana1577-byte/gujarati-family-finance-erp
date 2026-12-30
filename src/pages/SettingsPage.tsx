import React, { useState } from 'react';
import {
  Database,
  Download,
  Lock,
  Plus,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConfirmModal } from '../components/Common/ConfirmModal';
import { useApp } from '../context/AppContext';
import {
  db,
  exportFullBackup,
  resetAllFinancialData,
  restoreFullBackup,
  validateBackupPayload,
} from '../db/database';
import { compressImageFile, exportToJSON } from '../utils/exportUtils';
import { getTodayIST, hashPin } from '../utils/format';
import { generateUid } from '../utils/id';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    categories,
    canInstallPwa,
    promptInstallPwa,
    showToast,
  } = useApp();

  const [appName, setAppName] = useState(settings.appName);
  const [familyName, setFamilyName] = useState(settings.familyName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [fyStart, setFyStart] = useState(String(settings.financialYearStart));
  const [yearMode, setYearMode] = useState<'financial' | 'calendar'>(settings.yearMode);

  // PIN lock
  const [pinInput, setPinInput] = useState('');
  const [pinMsg, setPinMsg] = useState('');

  // Category manager
  const [catType, setCatType] = useState<'daily' | 'monthly' | 'annual' | 'budget'>('daily');
  const [newCatName, setNewCatName] = useState('');

  const [resetModalOpen, setResetModalOpen] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      appName: appName.trim() || 'પરિવાર નાણાં વ્યવસ્થાપન',
      familyName: familyName.trim(),
      tagline: tagline.trim() || 'આવક, ખર્ચ અને બચતનો સંપૂર્ણ હિસાબ',
      financialYearStart: Number(fyStart) || settings.financialYearStart,
      yearMode,
    });
    showToast('પ્રોફાઇલ અને સેટિંગ્સ સેવ થયા.');
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageFile(file, 320, 0.8);
    await updateSettings({ avatarDataUrl: dataUrl });
    showToast('પ્રોફાઇલ ફોટો અપડેટ થયો.');
    e.target.value = '';
  };

  const handleEnablePin = async () => {
    if (pinInput.trim().length < 4) {
      setPinMsg('PIN ઓછામાં ઓછા 4 અંકનો હોવો જોઈએ.');
      return;
    }
    const hashed = await hashPin(pinInput.trim());
    await updateSettings({ appLockEnabled: true, appLockPinHash: hashed });
    setPinInput('');
    setPinMsg('');
    showToast('લોકલ એપ લોક ચાલુ થઈ ગયો.');
  };

  const handleDisablePin = async () => {
    await updateSettings({ appLockEnabled: false, appLockPinHash: undefined });
    showToast('લોકલ એપ લોક બંધ કરાયો.');
  };

  const handleBackup = async () => {
    const payload = await exportFullBackup();
    exportToJSON(payload, `family-finance-backup-${getTodayIST()}.json`);
    showToast('સંપૂર્ણ JSON બેકઅપ (ફોટા સહિત) ડાઉનલોડ થયું.');
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const check = validateBackupPayload(parsed);
      if (!check.valid || !check.payload) {
        showToast(check.error || 'અમાન્ય બેકઅપ ફાઇલ.', 'error');
        return;
      }
      await restoreFullBackup(check.payload);
      showToast('બેકઅપ સફળતાપૂર્વક રિસ્ટોર થઈ ગયું.');
    } catch {
      showToast('JSON ફાઇલ વાંચવામાં ભૂલ આવી.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const nm = newCatName.trim();
    if (!nm) return;
    await db.categories.put({
      id: generateUid(`${catType}-cat`),
      type: catType,
      name: nm,
      isDefault: false,
      sortOrder: categories.filter((c) => c.type === catType).length + 1,
    });
    setNewCatName('');
    showToast('નવી કેટેગરી ઉમેરાઈ.');
  };

  const catList = categories.filter((c) => c.type === catType);

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>સેટિંગ્સ, બેકઅપ અને પ્રાઇવસી</h2>
          <p>એપનું નામ, પરિવારનું નામ, લોકલ ડેટા બેકઅપ અને કેટેગરી વ્યવસ્થાપન</p>
        </div>
      </div>

      {/* Offline & Privacy Disclaimer */}
      <div className="callout warn">
        <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>મહત્વની ગોપનીયતા અને સિંક માહિતી:</strong> તમારો તમામ નાણાકીય ડેટા ફક્ત આ ઉપકરણના <strong>IndexedDB</strong> માં જ સ્થાનિક રીતે સંગ્રહિત થાય છે.
          કોઈપણ વ્યક્તિગત માહિતી GitHub કે કોઈ બાહ્ય સર્વર પર મોકલાતી નથી. ઓથેન્ટિકેટેડ ક્લાઉડ બેકએન્ડ વગર અલગ-અલગ ઉપકરણો વચ્ચે ડેટા આપમેળે સિંક થશે નહીં — તેના માટે નીચેથી <strong>JSON બેકઅપ / રિસ્ટોર</strong> વાપરો.
        </div>
      </div>

      {/* Profile Customization */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 className="card-title" style={{ marginBottom: 12 }}>એપ અને પરિવારની ઓળખ</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14, flexWrap: 'wrap' }}>
          {settings.avatarDataUrl ? (
            <img src={settings.avatarDataUrl} alt="પ્રોફાઇલ" style={{ width: 62, height: 62, borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div className="avatar-circle" style={{ width: 62, height: 62, fontSize: 24 }}>₹</div>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> ફોટો બદલો
              <input type="file" accept="image/*" onChange={handleAvatarUpload} style={{ display: 'none' }} />
            </label>
            {settings.avatarDataUrl && (
              <button type="button" className="btn btn-ghost btn-sm text-rose" onClick={() => updateSettings({ avatarDataUrl: undefined })}>
                ફોટો દૂર કરો
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">એપ્લિકેશનનું નામ</label>
            <input className="input" value={appName} onChange={(e) => setAppName(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">પરિવારનું નામ</label>
            <input className="input" placeholder="દા.ત. તમારો પરિવાર" value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
          </div>
          <div className="form-field span-full">
            <label className="form-label">ટેગલાઇન</label>
            <input className="input" value={tagline} onChange={(e) => setTagline(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">વર્ષનો પ્રકાર</label>
            <select className="select" value={yearMode} onChange={(e) => setYearMode(e.target.value as 'financial' | 'calendar')}>
              <option value="financial">ભારતીય નાણાકીય વર્ષ (એપ્રિલ - માર્ચ)</option>
              <option value="calendar">કેલેન્ડર વર્ષ (જાન્યુઆરી - ડિસેમ્બર)</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">શરૂઆતનું વર્ષ</label>
            <input type="number" className="input" value={fyStart} onChange={(e) => setFyStart(e.target.value)} />
          </div>
          <div className="form-field span-full">
            <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
              સેટિંગ્સ સેવ કરો
            </button>
          </div>
        </form>
      </div>

      {/* Appearance & PWA Install */}
      <div className="grid-2">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 12 }}>દેખાવ અને મોબાઇલ એપ (PWA)</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn ${settings.theme === 'dark' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                onClick={() => updateSettings({ theme: 'dark' })}
              >
                ડાર્ક મોડ (ડિફોલ્ટ)
              </button>
              <button
                type="button"
                className={`btn ${settings.theme === 'light' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                onClick={() => updateSettings({ theme: 'light' })}
              >
                લાઇટ મોડ
              </button>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={settings.hideBalances}
                onChange={(e) => updateSettings({ hideBalances: e.target.checked })}
              />
              <span>પ્રાઇવસી માટે બેલેન્સ છુપાવો (₹ •••••)</span>
            </label>
            {canInstallPwa ? (
              <button type="button" className="btn btn-gold" onClick={promptInstallPwa}>
                <Smartphone size={16} /> 📲 એપ ઇન્સ્ટોલ કરો
              </button>
            ) : (
              <div className="text-muted" style={{ fontSize: 12 }}>
                મોબાઇલ Chrome માં "Add to Home Screen" અથવા બ્રાઉઝર મેનુમાંથી એપ ઇન્સ્ટોલ કરી શકાય છે.
              </div>
            )}
          </div>
        </div>

        {/* Optional Local App Lock */}
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 10 }}>
            <Lock size={16} /> લોકલ એપ લોક (PIN)
          </h3>
          <p className="text-muted" style={{ fontSize: 12, marginTop: 0 }}>
            મર્યાદા: આ PIN લોક માત્ર આ બ્રાઉઝરની સ્ક્રીન પૂરતો છે; બ્રાઉઝર ડેટા ક્લિયર અથવા DevTools સામે સંપૂર્ણ સુરક્ષા નથી.
          </p>
          {settings.appLockEnabled ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span className="badge badge-emerald" style={{ alignSelf: 'flex-start' }}>લોકલ PIN લોક સક્રિય છે</span>
              <button type="button" className="btn btn-danger btn-sm" style={{ alignSelf: 'flex-start' }} onClick={handleDisablePin}>
                PIN લોક બંધ કરો
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                className="input"
                placeholder="4-8 અંકનો PIN"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                style={{ maxWidth: 180 }}
              />
              <button type="button" className="btn btn-primary btn-sm" onClick={handleEnablePin}>
                લોક ચાલુ કરો
              </button>
            </div>
          )}
          {pinMsg && <div className="form-error">{pinMsg}</div>}
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 className="card-title" style={{ marginBottom: 10 }}>
          <Database size={16} /> બેકઅપ, રિસ્ટોર અને ડેટા મેનેજમેન્ટ
        </h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="button" className="btn btn-primary" onClick={handleBackup}>
            <Download size={16} /> JSON બેકઅપ ડાઉનલોડ કરો (ફોટા સહિત)
          </button>
          <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
            <Upload size={16} /> બેકઅપ રિસ્ટોર કરો
            <input type="file" accept="application/json,.json" onChange={handleRestore} style={{ display: 'none' }} />
          </label>
          <button type="button" className="btn btn-danger" onClick={() => setResetModalOpen(true)}>
            <RotateCcw size={16} /> બધો ડેટા રીસેટ કરો
          </button>
        </div>
      </div>

      {/* Editable Category Manager */}
      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 12 }}>કેટેગરી મેનેજર (ઉમેરો / દૂર કરો)</h3>
        <div className="tabs">
          <button type="button" className={`tab-btn ${catType === 'daily' ? 'is-active' : ''}`} onClick={() => setCatType('daily')}>
            રોજિંદો ખર્ચ
          </button>
          <button type="button" className={`tab-btn ${catType === 'monthly' ? 'is-active' : ''}`} onClick={() => setCatType('monthly')}>
            માસિક ખર્ચ
          </button>
          <button type="button" className={`tab-btn ${catType === 'annual' ? 'is-active' : ''}`} onClick={() => setCatType('annual')}>
            વાર્ષિક ખર્ચ
          </button>
          <button type="button" className={`tab-btn ${catType === 'budget' ? 'is-active' : ''}`} onClick={() => setCatType('budget')}>
            બજેટ કેટેગરી
          </button>
        </div>

        <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <input
            className="input"
            placeholder="નવી કેટેગરીનું નામ..."
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            style={{ flex: 1, minWidth: 180 }}
          />
          <button type="submit" className="btn btn-primary btn-sm">
            <Plus size={14} /> ઉમેરો
          </button>
        </form>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {catList.map((c) => (
            <span
              key={c.id}
              className="badge badge-muted"
              style={{ padding: '6px 10px', fontSize: 12.5, gap: 6 }}
            >
              {c.name}
              {!c.isDefault && (
                <button
                  type="button"
                  onClick={async () => {
                    await db.categories.delete(c.id);
                    showToast('કેટેગરી દૂર કરી.');
                  }}
                  style={{ border: 'none', background: 'transparent', padding: 0, display: 'inline-flex', color: 'var(--rose)' }}
                  aria-label="દૂર કરો"
                >
                  <Trash2 size={12} />
                </button>
              )}
            </span>
          ))}
        </div>
      </div>

      <ConfirmModal
        open={resetModalOpen}
        title="બધો ડેટા રીસેટ કરો"
        message="ચેતવણી: આનાથી તમામ આવક, ખર્ચ, બિલ, લોન, બચત, રોકાણ અને ફોટા કાયમ માટે કાઢી નાખવામાં આવશે. પહેલા JSON બેકઅપ લેવાની સલાહ છે. શું તમે આગળ વધવા માંગો છો?"
        confirmLabel="હા, રીસેટ કરો"
        danger
        onCancel={() => setResetModalOpen(false)}
        onConfirm={async () => {
          await resetAllFinancialData(true);
          setResetModalOpen(false);
          showToast('તમામ નાણાકીય ડેટા સાફ થઈ ગયો.');
        }}
      />
    </div>
  );
};
