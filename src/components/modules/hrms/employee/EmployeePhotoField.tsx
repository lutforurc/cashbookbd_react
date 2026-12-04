import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import httpService from '../../../services/httpService';
import { API_EMPLOYEE_PHOTO_URL } from '../../../services/apiRoutes';
import { resolveAssetUrl } from '../../../services/resolveAssetUrl';
import { Input } from '../../../utils/fields/FormControls';
import { FIELD_FILE_BUTTON, FIELD_HELP, FIELD_LABEL } from '../../../../theme/fieldStyles';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

/** The Blood Group dropdown's options, with an empty first choice. */
export const bloodGroupOptions = (placeholder: string) => [
  { id: '', name: placeholder },
  ...BLOOD_GROUPS.map((g) => ({ id: g, name: g })),
];

const MAX_BYTES = 3 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Sends the photo for a saved employee; resolves to the stored photo_path. */
export const uploadEmployeePhoto = async (id: number, file: File): Promise<string | null> => {
  const body = new FormData();
  body.append('photo', file);
  const res = await httpService.post(`${API_EMPLOYEE_PHOTO_URL}${id}`, body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  // foundData wraps twice: { data: { data: { photo_path } } }.
  return res?.data?.data?.data?.photo_path ?? null;
};

type Props = {
  /** The saved photo, shown until a new file is picked. */
  photoPath?: string | null;
  file: File | null;
  onChange: (file: File | null) => void;
};

const EmployeePhotoField = ({ photoPath, file, onChange }: Props) => {
  const { t } = useTranslation('common');
  const env = useSelector((s: any) => s.settings?.data?.env);
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState('');

  useEffect(() => {
    if (!file) {
      if (inputRef.current) inputRef.current.value = '';
      setPreview(resolveAssetUrl(photoPath || '', env));
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file, photoPath, env]);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] || null;
    if (picked && (!TYPES.includes(picked.type) || picked.size > MAX_BYTES)) {
      toast.error(t('employeePhoto.badFile'));
      e.target.value = '';
      return;
    }
    onChange(picked);
  };

  return (
    <div>
      <label htmlFor="employee_photo" className={FIELD_LABEL}>{t('employeePhoto.photo')}</label>
      <div className="flex items-center gap-2">
        {/* Passport-sized: about 25 x 30 mm, as it sits on the ID card. */}
        {preview ? (
          <img
            src={preview}
            alt={t('employeePhoto.photo')}
            className="w-[25mm] h-[30mm] shrink-0 rounded-sm border border-[rgb(var(--c-border))] bg-white object-cover"
          />
        ) : null}
        <Input
          ref={inputRef}
          id="employee_photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={pick}
          className={`w-full text-sm text-[rgb(var(--c-text))] ${FIELD_FILE_BUTTON}`}
        />
      </div>
      <p className={FIELD_HELP}>{t('employeePhoto.photoHint')}</p>
    </div>
  );
};

export default EmployeePhotoField;
