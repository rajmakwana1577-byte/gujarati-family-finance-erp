import React, { useEffect, useState } from 'react';
import { Camera, Eye, Trash2, Upload } from 'lucide-react';
import { db } from '../../db/database';
import { compressImageFile } from '../../utils/exportUtils';
import { generateUid } from '../../utils/id';
import { Modal } from './Modal';

interface ReceiptUploaderProps {
  attachmentId?: string;
  onChange: (attachmentId?: string) => void;
  label?: string;
}

export const ReceiptUploader: React.FC<ReceiptUploaderProps> = ({
  attachmentId,
  onChange,
  label = 'બિલ / રસીદનો ફોટો',
}) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    if (!attachmentId) {
      setPreview(null);
      setFileName('');
      return;
    }
    db.attachments.get(attachmentId).then((att) => {
      if (!active) return;
      if (att) {
        setPreview(att.dataUrl);
        setFileName(att.fileName);
      } else {
        setPreview(null);
      }
    });
    return () => {
      active = false;
    };
  }, [attachmentId]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file);
      const id = generateUid('att');
      await db.attachments.put({
        id,
        fileName: file.name,
        mimeType: file.type || 'image/jpeg',
        dataUrl,
        size: dataUrl.length,
        createdAt: new Date().toISOString(),
      });
      setPreview(dataUrl);
      setFileName(file.name);
      onChange(id);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemove = () => {
    onChange(undefined);
    setPreview(null);
    setFileName('');
  };

  return (
    <div className="form-field span-full">
      <label className="form-label">{label}</label>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 10,
          padding: 10,
          borderRadius: 'var(--radius-sm)',
          border: '1px dashed var(--border-strong)',
          background: 'var(--bg-input)',
        }}
      >
        {preview ? (
          <>
            <img
              src={preview}
              alt="બિલ પ્રિવ્યૂ"
              style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 8 }}
            />
            <div style={{ flex: 1, minWidth: 100 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, wordBreak: 'break-all' }}>{fileName || 'રસીદ'}</div>
              <div className="form-hint">IndexedDB માં સુરક્ષિત સંગ્રહિત</div>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setViewerOpen(true)}>
              <Eye size={14} /> જુઓ
            </button>
            <button type="button" className="btn btn-ghost btn-sm text-rose" onClick={handleRemove}>
              <Trash2 size={14} /> દૂર કરો
            </button>
          </>
        ) : (
          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
            {uploading ? <Camera size={15} /> : <Upload size={15} />}
            <span>{uploading ? 'અપલોડ થઈ રહ્યું છે...' : 'ફોટો અપલોડ / કેમેરા'}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFile}
              style={{ display: 'none' }}
              disabled={uploading}
            />
          </label>
        )}
      </div>
      <Modal open={viewerOpen} onClose={() => setViewerOpen(false)} title="બિલ / રસીદનો ફોટો" size="lg">
        {preview && (
          <img
            src={preview}
            alt="રસીદ"
            style={{ width: '100%', maxHeight: '72dvh', objectFit: 'contain', borderRadius: 8 }}
          />
        )}
      </Modal>
    </div>
  );
};
