import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, CheckCircle2, MapPin, Phone, ShieldAlert, Trash2, UserPlus, Volume2 } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { confirmEmergencyDispatch } from '../lib/api';
import { GlassCard, MagneticButton } from './GlassCard';

export function EmergencyView({
  language,
  user,
  contacts,
  pendingIntent,
  onAddContact,
  onDeleteContact,
  onAddNotification,
  onLogActivity,
  onSpeak,
  onSignIn,
}) {
  const es = TRANSLATIONS[language].emergencyStrings;

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState('');
  const [isPrimary, setIsPrimary] = useState(true);

  const [selectedContactId, setSelectedContactId] = useState(null);
  const [awaitingSosConfirm, setAwaitingSosConfirm] = useState(false);
  const [pendingCallContact, setPendingCallContact] = useState(null);
  const [pending112Confirm, setPending112Confirm] = useState(false);
  const [pendingDeleteContact, setPendingDeleteContact] = useState(null);
  const [includeLocation, setIncludeLocation] = useState(false);
  const [sendingSos, setSendingSos] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const sosDialogRef = useRef(null);
  const callDialogRef = useRef(null);
  const call112DialogRef = useRef(null);
  const deleteDialogRef = useRef(null);
  const prepareSosBtnRef = useRef(null);
  const call112BtnRef = useRef(null);

  const selectedContact =
    contacts.find((c) => c.id === selectedContactId) ||
    contacts.find((c) => c.isPrimary) ||
    contacts[0] ||
    null;

  useEffect(() => {
    if (awaitingSosConfirm) {
      sosDialogRef.current?.focus();
    }
  }, [awaitingSosConfirm]);

  useEffect(() => {
    if (pendingCallContact) {
      callDialogRef.current?.focus();
    }
  }, [pendingCallContact]);

  useEffect(() => {
    if (pending112Confirm) {
      call112DialogRef.current?.focus();
    }
  }, [pending112Confirm]);

  useEffect(() => {
    if (pendingDeleteContact) {
      deleteDialogRef.current?.focus();
    }
  }, [pendingDeleteContact]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (awaitingSosConfirm) {
          e.stopPropagation();
          setAwaitingSosConfirm(false);
          onSpeak(es.sosCancelled);
          window.requestAnimationFrame(() => prepareSosBtnRef.current?.focus());
        } else if (pendingCallContact) {
          e.stopPropagation();
          setPendingCallContact(null);
          onSpeak(es.callCancelled);
        } else if (pending112Confirm) {
          e.stopPropagation();
          setPending112Confirm(false);
          onSpeak(es.callCancelled);
          window.requestAnimationFrame(() => call112BtnRef.current?.focus());
        } else if (pendingDeleteContact) {
          e.stopPropagation();
          setPendingDeleteContact(null);
          onSpeak(es.removalCancelled);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [awaitingSosConfirm, es.callCancelled, es.removalCancelled, es.sosCancelled, onSpeak, pending112Confirm, pendingCallContact, pendingDeleteContact]);

  const requestLocationIfAllowed = () => {
    return new Promise((resolve) => {
      if (!includeLocation || !navigator.geolocation) {
        resolve(undefined);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        () => resolve(undefined),
        { timeout: 6000 },
      );
    });
  };

  const readContactsAloud = useCallback(() => {
    if (contacts.length === 0) {
      onSpeak(es.noContactsToRead);
      return;
    }
    const listText = contacts
      .map(
        (c, idx) =>
          `${idx + 1}. ${c.name}, ${c.relationship}${c.isPrimary ? `, ${es.primarySpokenTag}` : ''}${
            selectedContact?.id === c.id ? `, ${es.selectedSpokenTag}` : ''
          }`,
      )
      .join('. ');
    onSpeak(`${listText}. ${es.contactsListSuffix}`);
  }, [contacts, es.contactsListSuffix, es.noContactsToRead, es.primarySpokenTag, es.selectedSpokenTag, onSpeak, selectedContact?.id]);

  const handleConfirmSos = useCallback(async () => {
    setErrorMsg(null);
    if (!selectedContact) {
      setErrorMsg(es.noContactSaved);
      onSpeak(es.noContactSaved);
      return;
    }
    if (!user) {
      setErrorMsg(es.signInRequired);
      onSpeak(es.signInRequired);
      return;
    }

    setSendingSos(true);
    try {
      const location = await requestLocationIfAllowed();
      const confirmedReceipt = await confirmEmergencyDispatch({
        contactId: selectedContact.id,
        contactName: selectedContact.name,
        contactPhone: selectedContact.phone,
        includeLocation,
        location,
        confirmed: true,
      });
      setReceipt(confirmedReceipt);
      setAwaitingSosConfirm(false);
      await onAddNotification({
        title: es.notificationTitle,
        body: confirmedReceipt.message,
        severity: 'emergency',
      });
      onLogActivity('emergency', confirmedReceipt.message);
      onSpeak(confirmedReceipt.message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : es.sosFailedErr;
      setErrorMsg(msg);
      onSpeak(msg);
    } finally {
      setSendingSos(false);
    }
  }, [es.noContactSaved, es.notificationTitle, es.signInRequired, es.sosFailedErr, includeLocation, onAddNotification, onLogActivity, onSpeak, selectedContact, user]);

  const initiateCallConfirmed = useCallback(
    (contact) => {
      const sanitizedDial = contact.phone.replace(/[^+0-9]/g, '');
      setPendingCallContact(null);
      onLogActivity('emergency', `Initiated phone dialer for ${contact.name} (${contact.phone})`);
      onSpeak(`${es.dialingAnnouncement} ${contact.name}, ${contact.phone}.`);
      window.location.href = `tel:${sanitizedDial}`;
    },
    [es.dialingAnnouncement, onLogActivity, onSpeak],
  );

  useEffect(() => {
    if (!pendingIntent) return;
    if (pendingIntent.action === 'open_emergency') {
      const contactInfo = selectedContact
        ? `${es.selectedContactAnnouncement}: ${selectedContact.name}.`
        : es.noContactSaved;
      onSpeak(`${es.title}. ${contactInfo} ${es.openEmergencySuffix}`);
    } else if (pendingIntent.action === 'read_contacts') {
      readContactsAloud();
    } else if (pendingIntent.action === 'select_contact') {
      const q = (pendingIntent.contactQuery || '').toLowerCase().trim();
      const match =
        contacts.find((c) => c.name.toLowerCase().includes(q)) ||
        (q.includes('first') || q.includes('1') ? contacts[0] : undefined) ||
        (q.includes('second') || q.includes('2') ? contacts[1] : undefined);
      if (match) {
        setSelectedContactId(match.id);
        onSpeak(`${es.selectedContactAnnouncement}: ${match.name}, ${match.phone}.`);
      } else {
        onSpeak(es.contactNotFound.replace('{query}', pendingIntent.contactQuery || ''));
      }
    } else if (pendingIntent.action === 'share_location') {
      setIncludeLocation(true);
      onSpeak(es.locationCheckboxVoice);
    } else if (pendingIntent.action === 'trigger_sos') {
      setAwaitingSosConfirm(true);
      setReceipt(null);
      if (selectedContact) {
        onSpeak(es.confirmSosVoice.replace('{name}', selectedContact.name));
      } else {
        onSpeak(es.noContactSaved);
      }
    } else if (pendingIntent.action === 'confirm_sos' && awaitingSosConfirm) {
      void handleConfirmSos();
    } else if (pendingIntent.action === 'cancel_sos') {
      setAwaitingSosConfirm(false);
      setPendingCallContact(null);
      setPending112Confirm(false);
      onSpeak(es.sosCancelled);
    } else if (pendingIntent.action === 'call_112') {
      setPending112Confirm(true);
      onSpeak(es.confirm112Instructions);
    } else if (pendingIntent.action === 'call_contact') {
      const q = (pendingIntent.contactQuery || '').toLowerCase().trim();
      const target = (q ? contacts.find((c) => c.name.toLowerCase().includes(q)) : null) || selectedContact;
      if (target) {
        setSelectedContactId(target.id);
        setPendingCallContact(target);
        onSpeak(
          es.confirmCallVoice.replace('{name}', target.name).replace('{phone}', target.phone),
        );
      } else {
        onSpeak(es.noContactSaved);
      }
    } else if (pendingIntent.action === 'confirm_call' && pendingCallContact) {
      initiateCallConfirmed(pendingCallContact);
    }
  }, [pendingIntent?.nonce]);

  const handleAddContact = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await onAddContact({ name, phone, relationship: relationship || es.defaultRelationship, isPrimary });
      onSpeak(es.addedContactMsg.replace('{name}', name));
      setName('');
      setPhone('');
      setRelationship('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : es.saveContactErr;
      setErrorMsg(msg);
      onSpeak(msg);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            tabIndex={-1}
            data-page-heading
            className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--va-text)] focus:outline-none"
          >
            {es.title}
          </h1>
          <p className="text-base text-[var(--va-text-secondary)] mt-1">{es.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              onSpeak(
                `${es.subtitle} ${
                  selectedContact
                    ? `${es.selectedContactAnnouncement}: ${selectedContact.name}.`
                    : es.noContactSaved
                }`,
              )
            }
            className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-2"
          >
            <Volume2 className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
            {es.readOptionsBtn}
          </button>
          <button
            type="button"
            onClick={readContactsAloud}
            className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong text-sm font-semibold text-[var(--va-text)] inline-flex items-center gap-2"
          >
            <Volume2 className="w-4 h-4 text-[var(--va-primary)]" aria-hidden="true" />
            {es.readContactsBtn}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--va-danger-border)] bg-[var(--va-danger-bg)] p-4 text-[var(--va-danger-text)] font-medium text-base"
        >
          {errorMsg}
        </div>
      )}

      <AnimatePresence>
        {receipt && (
          <motion.section
            role="status"
            aria-label={es.receiptAria}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="rounded-2xl border border-[var(--va-success-border)] bg-[var(--va-success-bg)] p-6 space-y-3 shadow-sm"
          >
            <div className="flex items-center gap-3 text-[var(--va-success-text)]">
              <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold">{es.recordConfirmedTitle}</h2>
            </div>
            <p className="text-base font-medium text-[var(--va-text)]">{receipt.message}</p>
            <a
              href={receipt.telUri}
              onClick={() => onSpeak(`${es.dialingAnnouncement} ${receipt.contactName}.`)}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center gap-2"
            >
              <Phone className="w-5 h-5" aria-hidden="true" />
              {es.callPrefix} {receipt.contactName} ({es.callNowSuffix})
            </a>
          </motion.section>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <GlassCard
          as="section"
          ariaLabelledBy="sos-action-heading"
          className="lg:col-span-6 p-6 space-y-5 border-rose-400/55"
        >
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-7 h-7 text-rose-600 shrink-0" aria-hidden="true" />
            <h2 id="sos-action-heading" className="font-display text-xl font-bold text-[var(--va-text)]">
              {es.sosSectionHeading}
            </h2>
          </div>

          <p className="text-sm font-semibold text-[var(--va-text)]">
            {selectedContact
              ? `${es.selectedContactAnnouncement}: ${selectedContact.name} (${selectedContact.phone})`
              : es.noContactSaved}
          </p>

          <label className="flex items-start gap-3 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={includeLocation}
              onChange={(e) => {
                setIncludeLocation(e.target.checked);
                onSpeak(
                  e.target.checked
                    ? es.locationEnabledMsg
                    : es.locationDisabledMsg,
                );
              }}
              className="w-5 h-5 mt-0.5 rounded accent-[var(--va-primary)]"
            />
            <span className="text-base text-[var(--va-text-secondary)]">
              <MapPin className="w-4 h-4 inline mr-1.5 text-[var(--va-primary)]" aria-hidden="true" />
              {es.locationPermissionLabel}
            </span>
          </label>

          {!awaitingSosConfirm ? (
            <button
              ref={prepareSosBtnRef}
              type="button"
              onClick={() => {
                setAwaitingSosConfirm(true);
                setReceipt(null);
                onSpeak(
                  selectedContact
                    ? es.confirmSosVoice.replace('{name}', selectedContact.name)
                    : es.noContactSaved,
                );
              }}
              className="w-full min-h-[56px] px-6 py-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-display font-bold text-lg shadow-[0_10px_24px_rgba(225,29,72,0.28)]"
            >
              {es.prepareSosBtn}
            </button>
          ) : (
            <motion.div
              key="confirm-sos"
              ref={sosDialogRef}
              tabIndex={-1}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-sos-title"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setAwaitingSosConfirm(false);
                  onSpeak(es.sosCancelled);
                  window.requestAnimationFrame(() => prepareSosBtnRef.current?.focus());
                }
              }}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.14 }}
              className="rounded-xl border-2 border-rose-500 bg-[var(--va-surface-elevated)] p-5 space-y-4 focus:outline-none"
            >
              <h3 id="confirm-sos-title" className="font-display text-lg font-bold text-rose-800">
                {es.confirmSosTitle}
              </h3>
              <p className="text-base text-[var(--va-text)]">
                {selectedContact
                  ? es.confirmSosPrompt
                      .replace('{name}', selectedContact.name)
                      .replace('{phone}', selectedContact.phone)
                  : es.noContactSaved}
              </p>
              {!user && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] text-white text-sm font-semibold"
                >
                  {es.signInToEnableSos}
                </button>
              )}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={sendingSos || !selectedContact}
                  onClick={() => void handleConfirmSos()}
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold"
                >
                  {sendingSos ? es.confirmingBtn : es.confirmSosBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAwaitingSosConfirm(false);
                    onSpeak(es.sosCancelled);
                    window.requestAnimationFrame(() => prepareSosBtnRef.current?.focus());
                  }}
                  className="min-h-[48px] px-5 py-3 rounded-xl va-glass-strong text-[var(--va-text)] font-semibold"
                >
                  {es.cancelBtn}
                </button>
              </div>
            </motion.div>
          )}

          {pendingCallContact && (
            <div
              ref={callDialogRef}
              tabIndex={-1}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-call-title"
              className="rounded-xl border-2 border-[var(--va-primary)] bg-[var(--va-surface-elevated)] p-5 space-y-4 focus:outline-none"
            >
              <h3 id="confirm-call-title" className="font-display text-lg font-bold text-[var(--va-text)]">
                {es.confirmCallTitle}
              </h3>
              <p className="text-base text-[var(--va-text)]">
                {es.confirmCallPrompt
                  .replace('{name}', pendingCallContact.name)
                  .replace('{phone}', pendingCallContact.phone)}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => initiateCallConfirmed(pendingCallContact)}
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] text-white font-bold inline-flex items-center gap-2"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  {es.confirmCallBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingCallContact(null);
                    onSpeak(es.callCancelled);
                  }}
                  className="min-h-[48px] px-5 py-3 rounded-xl va-glass-strong text-[var(--va-text)] font-semibold"
                >
                  {es.cancelBtn}
                </button>
              </div>
            </div>
          )}

          {pending112Confirm && (
            <div
              ref={call112DialogRef}
              tabIndex={-1}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-112-title"
              className="rounded-xl border-2 border-rose-600 bg-[var(--va-surface-elevated)] p-5 space-y-4 focus:outline-none"
            >
              <h3 id="confirm-112-title" className="font-display text-lg font-bold text-rose-800">
                {es.confirm112Title}
              </h3>
              <p className="text-base text-[var(--va-text)]">{es.confirm112Instructions}</p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="tel:112"
                  onClick={() => {
                    setPending112Confirm(false);
                    onLogActivity('emergency', 'Opened phone dialer for Emergency Helpline 112');
                    onSpeak(`${es.dialingAnnouncement} 112.`);
                  }}
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-2"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  {es.confirm112Btn}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setPending112Confirm(false);
                    onSpeak(es.callCancelled);
                    window.requestAnimationFrame(() => call112BtnRef.current?.focus());
                  }}
                  className="min-h-[48px] px-5 py-3 rounded-xl va-glass-strong text-[var(--va-text)] font-semibold"
                >
                  {es.cancelBtn}
                </button>
              </div>
            </div>
          )}

          <div
            role="note"
            className="rounded-xl border border-[var(--va-warn-border)] bg-[var(--va-warn-bg)] p-4 text-sm font-medium text-[var(--va-warn-text)]"
          >
            {es.honestNote}
          </div>

          <div className="pt-4 border-t border-[var(--va-border-subtle)] space-y-3">
            <h3 className="text-sm font-semibold text-[var(--va-text-secondary)]">
              {es.dialOptionsHeading}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {selectedContact && (
                <button
                  type="button"
                  onClick={() => {
                    setPendingCallContact(selectedContact);
                    onSpeak(
                      es.confirmCallButtonVoice
                        .replace('{name}', selectedContact.name)
                        .replace('{phone}', selectedContact.phone),
                    );
                  }}
                  className="min-h-[48px] px-4 py-3 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] text-white font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  {es.callPrefix} {selectedContact.name}
                </button>
              )}
              <button
                ref={call112BtnRef}
                type="button"
                onClick={() => {
                  setPending112Confirm(true);
                  onSpeak(es.confirm112Instructions);
                }}
                className="min-h-[48px] px-4 py-3 rounded-xl va-glass-strong border border-rose-500/50 hover:bg-[var(--va-surface-elevated)] text-[var(--va-text)] font-semibold inline-flex items-center justify-center gap-2"
              >
                <Phone className="w-4 h-4 text-rose-600" aria-hidden="true" />
                {es.call112Btn}
              </button>
              <a
                href="tel:911"
                className="min-h-[48px] px-4 py-3 rounded-xl va-glass-strong hover:bg-[var(--va-surface-elevated)] text-[var(--va-text)] font-semibold inline-flex items-center justify-center gap-2"
              >
                <Phone className="w-4 h-4 text-rose-600" aria-hidden="true" />
                {es.call911Btn}
              </a>
            </div>
          </div>
        </GlassCard>

        <GlassCard
          as="section"
          ariaLabelledBy="contacts-heading"
          className="lg:col-span-6 p-6 space-y-6"
        >
          <h2 id="contacts-heading" className="font-display text-xl font-bold text-[var(--va-text)]">
            {es.contactsHeading}
          </h2>

          <form onSubmit={(e) => void handleAddContact(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ec-name" className="block text-sm font-semibold text-[var(--va-text)] mb-1">
                  {es.contactNameLabel}
                </label>
                <input
                  id="ec-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={es.contactNamePlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--va-border)] bg-white/75 text-[var(--va-text)] text-base"
                />
              </div>
              <div>
                <label htmlFor="ec-phone" className="block text-sm font-semibold text-[var(--va-text)] mb-1">
                  {es.phoneLabel}
                </label>
                <input
                  id="ec-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={es.phonePlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--va-border)] bg-white/75 text-[var(--va-text)] text-base"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label htmlFor="ec-rel" className="block text-sm font-semibold text-[var(--va-text)] mb-1">
                  {es.relationshipLabel}
                </label>
                <input
                  id="ec-rel"
                  type="text"
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder={es.relationshipPlaceholder}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--va-border)] bg-white/75 text-[var(--va-text)] text-base"
                />
              </div>
              <label className="inline-flex items-center gap-2.5 cursor-pointer min-h-[44px] sm:mt-6">
                <input
                  type="checkbox"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                  className="w-5 h-5 rounded accent-[var(--va-primary)]"
                />
                <span className="text-sm font-semibold text-[var(--va-text)]">{es.primaryContactCheckbox}</span>
              </label>
            </div>

            <MagneticButton
              type="submit"
              className="min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#1474C9] to-[#238AE6] text-white font-semibold inline-flex items-center gap-2 shadow-[0_8px_20px_rgba(20,116,201,0.24)]"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              {es.saveContactBtn}
            </MagneticButton>
          </form>

          {pendingDeleteContact && (
            <div
              ref={deleteDialogRef}
              tabIndex={-1}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-contact-title"
              className="rounded-xl border-2 border-rose-500 bg-[var(--va-danger-bg)] p-4 space-y-3 focus:outline-none"
            >
              <h3 id="delete-contact-title" className="font-display text-base font-bold text-[var(--va-danger-text)]">
                {es.removeConfirmTitle}
              </h3>
              <p className="text-sm font-medium text-[var(--va-danger-text)]">
                {es.removeDialogPrompt
                  .replace('{name}', pendingDeleteContact.name)
                  .replace('{phone}', pendingDeleteContact.phone)}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const target = pendingDeleteContact;
                    setPendingDeleteContact(null);
                    await onDeleteContact(target.id);
                    onSpeak(es.removedContactMsg.replace('{name}', target.name));
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold text-sm"
                >
                  {es.removeConfirmBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingDeleteContact(null);
                    onSpeak(es.removalCancelled);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl va-glass-strong text-[var(--va-text)] font-semibold text-sm"
                >
                  {es.cancelBtn}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-3 pt-4 border-t border-[var(--va-border-subtle)]">
            {contacts.length === 0 ? (
              <p className="text-base text-[var(--va-text-secondary)]">{es.noContactsToRead}</p>
            ) : (
              contacts.map((contact) => {
                const isSelected = selectedContact?.id === contact.id;
                return (
                  <div
                    key={contact.id}
                    className={`flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl va-glass-strong ${
                      isSelected ? 'ring-2 ring-[var(--va-primary)]' : ''
                    }`}
                  >
                    <div>
                      <p className="font-bold text-[var(--va-text)] text-base">
                        {contact.name} {contact.isPrimary ? `· ${es.primaryTag}` : ''}
                      </p>
                      <p className="text-sm text-[var(--va-text-secondary)] font-mono-tabular">
                        {contact.phone} · {contact.relationship}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedContactId(contact.id);
                          onSpeak(`${es.selectedContactAnnouncement}: ${contact.name}.`);
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-emerald-700 text-white'
                            : 'va-glass text-[var(--va-text)]'
                        }`}
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        {isSelected ? es.selectedBtn : es.selectBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingCallContact(contact);
                          onSpeak(
                            es.confirmCallButtonVoice
                              .replace('{name}', contact.name)
                              .replace('{phone}', contact.phone),
                          );
                        }}
                        aria-label={es.callContactAria.replace('{name}', contact.name)}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#1474C9] to-[#238AE6] text-white text-sm font-semibold inline-flex items-center gap-1.5"
                      >
                        <Phone className="w-4 h-4" aria-hidden="true" />
                        {es.callBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingDeleteContact(contact);
                          onSpeak(es.confirmRemoveVoice.replace('{name}', contact.name));
                        }}
                        aria-label={es.removeContactAria.replace('{name}', contact.name)}
                        className="min-h-[44px] min-w-[44px] p-2 rounded-lg border border-rose-400/50 text-rose-700 hover:bg-rose-100 inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
