import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { FiCamera } from 'react-icons/fi';
import userSix from '../images/user/user-06.png';
import { useDispatch, useSelector } from 'react-redux';
import { requestProfilePhoneOtp, updateProfile, uploadUserPhoto } from '../components/modules/user/userSlice';
import { Input } from '../components/utils/fields/FormControls';
import InputElement from '../components/utils/fields/InputElement';
import { toast } from 'react-toastify';
import HelmetTitle from '../components/utils/others/HelmetTitle';
import { useTranslation } from 'react-i18next';
import { CARD } from '../theme/surfaceStyles';
import { buttonClass, ICON_BUTTON } from '../theme/buttonStyles';

const Profile = () => {
  const dispatch: any = useDispatch();
  const { t } = useTranslation('common');

  // ✅ auth me
  const { me } = useSelector((state: any) => state.auth || {});
  const settings = useSelector((state: any) => state.settings);

  // ✅ user reducer state (safe)
  const userState = useSelector((state: any) => state.user || state.users || {});
  const {
    uploadLoading = false,
    photoUrl = null,
    errors = null,
  } = userState;

  // ✅ preview states (default images)
  const [profilePreview, setProfilePreview] = useState<string>(userSix);
  // The photo picked on this visit; it wins over the saved one so the change shows at once.
  const [pickedPhoto, setPickedPhoto] = useState<string>('');

  // ✅ sync preview from reducer upload result
  useEffect(() => {
    if (photoUrl) setProfilePreview(photoUrl);
  }, [photoUrl]);

  // ✅ sync preview from me (if backend returns these)
  useEffect(() => {
    if (me?.photo_url) setProfilePreview(me.photo_url);
  }, [me]);

  // ✅ cleanup blob URLs (prevent memory leak)
  useEffect(() => {
    return () => {
      if (
        typeof profilePreview === 'string' &&
        profilePreview.startsWith('blob:')
      ) {
        URL.revokeObjectURL(profilePreview);
      }
    };
  }, [profilePreview]);

  // Editing the user's own name and phone. Email is the login, and role and
  // branch are permissions, so those stay with user management.
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', otp: '', email: '', current_password: '' });
  // The number a code was last sent to; the code box shows while it is still the one typed.
  const [otpSentTo, setOtpSentTo] = useState('');

  const digits = (v: any) => String(v ?? '').replace(/\D+/g, '');
  const phoneChanged = digits(form.phone) !== digits(me?.phone);
  const awaitingOtp = phoneChanged && otpSentTo !== '' && otpSentTo === digits(form.phone);

  // The email is a login, so a new one is confirmed with the current password.
  const emailChanged = form.email.trim() !== '' && form.email.trim() !== String(me?.email ?? '');

  const startEdit = () => {
    setForm({ name: me?.name ?? '', phone: me?.phone ?? '', otp: '', email: me?.email ?? '', current_password: '' });
    setOtpSentTo('');
    setEditing(true);
  };

  // A new phone must be proven first: the server texts a code to it.
  const sendOtp = () => {
    setSaving(true);
    dispatch(
      requestProfilePhoneOtp(form.phone.trim(), (res: any) => {
        setSaving(false);
        if (!res?.success) {
          toast.error(res?.message || 'Something went wrong.');
          return;
        }
        setOtpSentTo(digits(form.phone));
        setForm((f) => ({ ...f, otp: '' }));
        toast.success(t('uiLabel.OTP sent to {{phone}}', { phone: form.phone.trim() }));
      })
    );
  };

  const saveProfile = (e: FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) {
      toast.error(t('uiLabel.Name is required'));
      return;
    }
    if (emailChanged && !form.current_password) {
      toast.error(t('uiLabel.Enter your current password'));
      return;
    }
    if (phoneChanged && !awaitingOtp) {
      sendOtp();
      return;
    }
    if (phoneChanged && !form.otp.trim()) {
      toast.error(t('uiLabel.Enter OTP'));
      return;
    }
    setSaving(true);
    dispatch(
      updateProfile(
        {
          name,
          phone: form.phone.trim(),
          ...(phoneChanged ? { otp: form.otp.trim() } : {}),
          ...(emailChanged ? { email: form.email.trim(), current_password: form.current_password } : {}),
        },
        (res: any) => {
          setSaving(false);
          if (!res?.success) {
            toast.error(res?.message || 'Something went wrong.');
            return;
          }
          // The header and this page both read auth.me.
          dispatch({
            type: 'AUTH/login/success',
            payload: {
              ...me,
              name: res?.data?.name ?? name,
              phone: res?.data?.phone ?? me?.phone ?? null,
              email: res?.data?.email ?? me?.email,
            },
          });
          toast.success(t('uiLabel.Profile updated'));
          setOtpSentTo('');
          setEditing(false);
        }
      )
    );
  };

  const validateImage = (file: File, maxMB = 3) => {
    if (!file) return { ok: false, msg: 'No file selected' };
    if (!file.type?.startsWith('image/')) {
      return { ok: false, msg: 'Please select an image file' };
    }
    const maxBytes = maxMB * 1024 * 1024;
    if (file.size > maxBytes) {
      return { ok: false, msg: `Max ${maxMB}MB allowed` };
    }
    return { ok: true, msg: '' };
  };

  // ✅ Profile photo upload
  const handleProfileChange = (e: any) => {
    const file: File | undefined = e.target.files?.[0];
    if (!file) return;

    const v = validateImage(file, 2);
    if (!v.ok) {
      toast.error(v.msg);
      e.target.value = '';
      return;
    }

    // ✅ instant preview
    const localUrl = URL.createObjectURL(file);
    setProfilePreview(localUrl);
    setPickedPhoto(localUrl);

    // ✅ upload via redux action
    dispatch(
      uploadUserPhoto(file, (res: any) => {
        if (res?.success) {
          const url = res?.url || res?.data?.url || res?.data?.photo_url;
          if (url) {
            setProfilePreview(url);
            setPickedPhoto(url);
          }
        } else {
          setPickedPhoto('');
          toast.error(res?.error?.message || res?.message || 'Photo upload failed');
        }
      })
    );
  };

  // /me sends company and branch as plain names; a fresh login may not, so the
  // settings the app already holds stand in. Empty rows are not drawn.
  const text = (v: any) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
  const details = [
    { label: t('uiLabel.Email'), value: text(me?.email) },
    { label: t('uiLabel.Phone'), value: text(me?.phone) },
    { label: t('uiLabel.Company'), value: text(me?.company) || text(settings?.data?.company?.name) },
    { label: t('uiLabel.Branch'), value: text(me?.branch) || text(settings?.data?.branch?.name) },
  ].filter((d) => d.value);

  return (
    <>
      <HelmetTitle title={t('uiLabel.Profile')} />

      <div className={`${CARD} mx-auto mt-4 max-w-3xl p-4 shadow-default sm:p-6`}>
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <div className="relative h-24 w-24 shrink-0">
            <img
              src={pickedPhoto || me?.profile_photo || profilePreview}
              alt={t('uiLabel.Profile photo')}
              className="h-full w-full rounded-full border border-[rgb(var(--c-border))] object-cover"
              // A saved photo whose file is gone shows the default picture.
              onError={(e) => {
                if (e.currentTarget.src !== new URL(userSix, location.href).href) e.currentTarget.src = userSix;
              }}
            />

            <label
              htmlFor="profile"
              className={`${ICON_BUTTON} absolute -bottom-1 -right-1 cursor-pointer`}
              title={t('uiLabel.Change Photo')}
            >
              <FiCamera />
              <Input
                type="file"
                name="profile"
                id="profile"
                className="sr-only"
                accept="image/*"
                onChange={handleProfileChange}
                disabled={uploadLoading}
              />
            </label>
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="break-words text-xl font-semibold text-[rgb(var(--c-text))]">
              {me?.name || t('uiLabel.User')}
            </h3>
            {me?.email ? (
              <p className="break-all text-sm text-[rgb(var(--c-text-muted))]">{me.email}</p>
            ) : null}
          </div>

          {editing ? null : (
            <button
              type="button"
              onClick={startEdit}
              className={buttonClass('outline', 'w-full px-4 text-sm sm:w-auto')}
            >
              {t('uiLabel.Edit')}
            </button>
          )}
        </div>

        {errors ? <p className="mt-3 text-sm text-danger">{String(errors)}</p> : null}

        {editing ? (
          <form
            onSubmit={saveProfile}
            className="mt-6 border-t border-[rgb(var(--c-border))] pt-6"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InputElement
                id="profile-name"
                name="name"
                label={t('uiLabel.Name')}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <InputElement
                id="profile-email"
                name="email"
                label={t('uiLabel.Email')}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              {emailChanged ? (
                <InputElement
                  id="profile-current-password"
                  name="current_password"
                  type="password"
                  label={t('uiLabel.Current Password')}
                  value={form.current_password}
                  onChange={(e) => setForm({ ...form, current_password: e.target.value })}
                />
              ) : null}
              <InputElement
                id="profile-phone"
                name="phone"
                label={t('uiLabel.Phone')}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              {awaitingOtp ? (
                <div>
                  <InputElement
                    id="profile-otp"
                    name="otp"
                    label={t('uiLabel.OTP Code')}
                    value={form.otp}
                    onChange={(e) => setForm({ ...form, otp: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={sendOtp}
                    disabled={saving}
                    className="mt-1 text-xs text-[rgb(var(--c-text-muted))] underline hover:text-[rgb(var(--c-text))] disabled:opacity-60"
                  >
                    {t('uiLabel.Resend OTP')}
                  </button>
                </div>
              ) : null}
            </div>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={saving}
                className={buttonClass('outline', 'px-4 text-sm')}
              >
                {t('uiLabel.Cancel')}
              </button>
              <button type="submit" disabled={saving} className={buttonClass('default', 'px-4 text-sm')}>
                {saving
                  ? t('uiLabel.Saving…')
                  : phoneChanged && !awaitingOtp
                    ? t('uiLabel.Send OTP')
                    : t('uiLabel.Save')}
              </button>
            </div>
          </form>
        ) : details.length > 0 ? (
          <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-4 border-t border-[rgb(var(--c-border))] pt-6 sm:grid-cols-2">
            {details.map((d) => (
              <div key={d.label} className="min-w-0">
                <dt className="text-xs text-[rgb(var(--c-text-muted))]">{d.label}</dt>
                <dd className="break-words text-sm text-[rgb(var(--c-text))]">{d.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </>
  );
};

export default Profile;
