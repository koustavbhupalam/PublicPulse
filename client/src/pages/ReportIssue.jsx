import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Camera, Crosshair, ArrowLeft, ArrowRight, Send, X, Check, Pencil, Lock, RotateCcw, Sparkles } from 'lucide-react';
import api, { errMsg } from '../api/client';
import useFetch from '../hooks/useFetch';
import { useMeta } from '../context/MetaContext';
import { useAuth } from '../context/AuthContext';
import { Page } from '../components/Layout';
import { CategoryIcon, PageHeader } from '../components/ui';
import { MapPicker, PointMap } from '../components/Maps';
import { CATEGORY_META, SEVERITY_META } from '../lib/format';

const STEPS = ['Service', 'Details', 'Location', 'Review'];
const SEVERITY_HELP = {
  low: 'Inconvenience, can wait a week',
  medium: 'Needs attention within days',
  high: 'Affects many people or safety',
  critical: 'Immediate danger: escalated straight away',
};

function nearestWard(wards, p) {
  let best = null;
  let d = Infinity;
  for (const w of wards) {
    const x = (w.lat - p.lat) ** 2 + (w.lng - p.lng) ** 2;
    if (x < d) {
      d = x;
      best = w;
    }
  }
  return best?.name || '';
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Unsent text fields survive a reload (per user). Photos cannot be stored this way.
const draftKey = (user) => `pp_report_draft_${user?._id || 'anon'}`;
function readDraft(user) {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(user)) || 'null');
    return d && typeof d === 'object' && d.form ? d : null;
  } catch {
    return null;
  }
}
function writeDraft(user, value) {
  try {
    if (value) localStorage.setItem(draftKey(user), JSON.stringify(value));
    else localStorage.removeItem(draftKey(user));
  } catch {
    /* storage blocked: drafts are a convenience only */
  }
}
const isBlank = (f) => !f.category && !f.title.trim() && !f.description.trim() && !f.location.address && f.location.lat == null;

export default function ReportIssue() {
  const meta = useMeta();
  const { user } = useAuth();
  const navigate = useNavigate();
  const emptyForm = () => ({
    category: '',
    subType: '',
    service: '',
    title: '',
    description: '',
    severity: 'medium',
    location: { lat: null, lng: null, ward: user?.jurisdiction?.ward || '', address: '' },
  });
  const [draft] = useState(() => readDraft(user));
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [visionStatus, setVisionStatus] = useState('');
  const [photos, setPhotos] = useState([]);
  const [form, setForm] = useState(() => {
    const base = emptyForm();
    if (!draft) return base;
    return { ...base, ...draft.form, location: { ...base.location, ...(draft.form.location || {}) } };
  });
  const [restored, setRestored] = useState(() => !isBlank(form));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setLoc = (patch) => setForm((f) => ({ ...f, location: { ...f.location, ...patch } }));
  const cat = meta.categories.find((c) => c.key === form.category);
  const { data: services } = useFetch(form.category ? '/services' : null, { category: form.category, sort: 'name' });
  const previews = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);

  // What still blocks each step (empty = done).
  const missing = [
    form.category ? [] : ['Pick the public service this is about'],
    [!form.title.trim() && 'Add a short title', !form.description.trim() && 'Describe the problem'].filter(Boolean),
    form.location.ward || form.location.lat != null ? [] : ['Pin the spot on the map or choose a ward'],
    [],
  ];
  const canNext = missing[step].length === 0;
  /** First step before `i` that is still incomplete, or -1. */
  const firstBlocked = (i) => missing.slice(0, i).findIndex((m) => m.length);

  // Effects must return nothing: newer browsers make scrollTo return a Promise, which React would call as cleanup.
  useEffect(() => {
    writeDraft(user, isBlank(form) ? null : { form, savedAt: Date.now() });
  }, [form, user]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  const goTo = (i) => {
    if (i <= step) return setStep(i);
    const blocked = firstBlocked(i);
    if (blocked !== -1) {
      setStep(blocked);
      return toast.error(`${STEPS[blocked]}: ${missing[blocked][0]}.`);
    }
    setStep(i);
  };

  const discardDraft = () => {
    writeDraft(user, null);
    setForm(emptyForm());
    setPhotos([]);
    setVisionStatus('');
    setStep(0);
    setRestored(false);
  };

  const applyAiSuggestion = (data, { overwriteDescription = false } = {}) => {
    const validCats = new Set(meta.categories.map((c) => c.key));
    const validSevs = new Set(meta.severities);
    setForm((f) => {
      const nextCat = validCats.has(data.category) ? data.category : f.category;
      const catChanged = nextCat !== f.category;
      const matchedCatObj = meta.categories.find((c) => c.key === nextCat);
      const validSubTypes = new Set(matchedCatObj?.subTypes || []);
      const nextSubType =
        typeof data.subType === 'string' && validSubTypes.has(data.subType.trim())
          ? data.subType.trim()
          : catChanged
            ? ''
            : f.subType;
      return {
        ...f,
        category: nextCat,
        subType: nextSubType,
        service: catChanged ? '' : f.service,
        title: typeof data.title === 'string' && data.title.trim() ? data.title.trim().slice(0, 140) : f.title,
        description:
          typeof data.description === 'string' && data.description.trim() && (overwriteDescription || !f.description.trim())
            ? data.description.trim().slice(0, 3000)
            : f.description,
        severity: validSevs.has(data.severity) ? data.severity : f.severity,
      };
    });
  };

  const suggestWithAi = async () => {
    const desc = form.description.trim();
    if (!desc) return toast.error('Describe the problem first so AI can suggest details.');
    setAiBusy(true);
    try {
      const { data } = await api.post('/ai/suggest', { description: desc });
      applyAiSuggestion(data, { overwriteDescription: false });
      toast.success('AI filled suggested title, severity & service category.');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setAiBusy(false);
    }
  };

  const analyzePhotoWithAi = async (photoFile) => {
    setAiBusy(true);
    setVisionStatus('Inspecting photo with Gemini Vision…');
    try {
      const imageBase64 = await fileToBase64(photoFile);
      const { data } = await api.post('/ai/analyze-photo', {
        imageBase64,
        mimeType: photoFile.type || 'image/jpeg',
        description: form.description,
        category: form.category,
      });
      applyAiSuggestion(data, { overwriteDescription: !form.description.trim() });
      setVisionStatus('Auto-filled title, description, severity & category from photo.');
      toast.success('Gemini Vision analyzed the photo and filled report fields.');
    } catch (err) {
      setVisionStatus('');
      toast.error(errMsg(err));
    } finally {
      setAiBusy(false);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return toast.error('Location is not available in this browser.');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLoc({ ...p, ward: nearestWard(meta.wards, p) });
      },
      () => toast.error('Could not get your location. Click on the map instead.'),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const addPhotos = async (files) => {
    const incoming = Array.from(files || []);
    if (!incoming.length) return;
    const list = [...photos, ...incoming].slice(0, 3);
    if (list.some((f) => f.size > 5 * 1024 * 1024)) return toast.error('Each photo must be under 5 MB.');
    const hadPhotos = photos.length > 0;
    setPhotos(list);
    if (!hadPhotos && list[0]) {
      await analyzePhotoWithAi(list[0]);
    }
  };

  const submit = async () => {
    setBusy(true);
    try {
      const fd = new FormData();
      for (const k of ['category', 'subType', 'title', 'description', 'severity', 'service']) if (form[k]) fd.append(k, form[k]);
      fd.append('location', JSON.stringify(form.location));
      photos.forEach((p) => fd.append('photos', p));
      const { data } = await api.post('/complaints', fd);
      const c = data.complaint;
      writeDraft(user, null);
      toast.success(c.assignedTo ? `${c.code} routed to ${c.assignedTo.designation}` : `${c.code} submitted`, { duration: 5000 });
      navigate(`/complaints/${c._id}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHeader title="Report an issue" subtitle="Takes about a minute. We route it to the responsible officer automatically." />
      {restored && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          <span>We restored your unsent report. Photos are not kept in drafts; add them again in Details.</span>
          <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={discardDraft}>
            <RotateCcw className="h-3.5 w-3.5" /> Start over
          </button>
        </div>
      )}
      <nav aria-label="Report steps">
        <ol className="mb-6 grid grid-cols-4 gap-2">
          {STEPS.map((s, i) => {
            const current = i === step;
            const locked = i > step && firstBlocked(i) !== -1;
            const done = !current && !locked && i < STEPS.length - 1 && missing[i].length === 0;
            return (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-current={current ? 'step' : undefined}
                  aria-disabled={locked || undefined}
                  title={locked ? `Finish ${STEPS[firstBlocked(i)]} first` : `Go to ${s}`}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-lg border px-1 py-2 text-xs font-semibold transition sm:px-3 sm:text-sm ${
                    current
                      ? 'border-brand-600 bg-brand-50 text-brand-800'
                      : locked
                        ? 'cursor-not-allowed border-slate-200 text-ink-500 opacity-70'
                        : 'border-brand-200 text-brand-700 hover:bg-brand-50'
                  }`}
                >
                  {done ? (
                    <Check className="h-3.5 w-3.5 shrink-0" />
                  ) : locked ? (
                    <Lock className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
                  ) : (
                    <span className="hidden sm:inline">{i + 1}.</span>
                  )}
                  <span>{s}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="card p-6">
        {step === 0 && (
          <div>
            <h2 className="font-semibold">Which public service is this about?</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {meta.categories.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, category: c.key, subType: f.category === c.key ? f.subType : '', service: f.category === c.key ? f.service : '' }))}
                  className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition ${form.category === c.key ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 hover:border-brand-200'}`}
                >
                  <CategoryIcon category={c.key} />
                  <span className="text-sm font-semibold">{c.label}</span>
                  <span className="text-xs text-ink-500">{CATEGORY_META[c.key]?.hint}</span>
                </button>
              ))}
            </div>
            {cat && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <span className="label">Type of issue</span>
                  <div className="flex flex-wrap gap-2">
                    {cat.subTypes.map((s) => (
                      <button key={s} type="button" onClick={() => set('subType', s)} className={`rounded-full border px-3 py-1.5 text-sm ${form.subType === s ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 hover:border-brand-400'}`}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="svc">Specific facility (optional)</label>
                  <select id="svc" className="input" value={form.service} onChange={(e) => set('service', e.target.value)}>
                    <option value="">Not sure / not listed</option>
                    {services?.items?.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <div>
                <label className="label" htmlFor="title">Short title</label>
                <input id="title" className="input" maxLength={140} placeholder="e.g. Deep pothole near the bus stop" value={form.title} onChange={(e) => set('title', e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="desc">What is the problem?</label>
                <textarea id="desc" rows={5} maxLength={3000} className="input" placeholder="Describe what you saw, since when, and who is affected." value={form.description} onChange={(e) => set('description', e.target.value)} />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    className="btn-secondary px-3 py-1.5 text-xs"
                    disabled={aiBusy || !form.description.trim()}
                    onClick={suggestWithAi}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {aiBusy ? 'Asking Gemini AI…' : 'Suggest with Gemini AI'}
                  </button>
                  <span className="text-xs text-ink-500">Fills title, severity &amp; service</span>
                </div>
              </div>
              <div>
                <span className="label">Severity</span>
                <div className="grid grid-cols-2 gap-2">
                  {meta.severities.map((s) => (
                    <button key={s} type="button" onClick={() => set('severity', s)} className={`rounded-lg border p-3 text-left ${form.severity === s ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200'}`}>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${SEVERITY_META[s].cls}`}>{SEVERITY_META[s].label}</span>
                      <span className="mt-1 block text-xs text-ink-500">{SEVERITY_HELP[s]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div>
              <span className="label">Photo evidence (up to 3 — auto-fills with Gemini Vision)</span>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-8 text-center hover:border-brand-400">
                <Camera className="h-8 w-8 text-ink-500" />
                <span className="text-sm font-medium">Click to add photos</span>
                <span className="text-xs text-ink-500">JPG, PNG or WEBP · max 5 MB each · AI reads photo</span>
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => addPhotos(e.target.files)} />
              </label>
              {visionStatus && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-brand-800">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>{visionStatus}</span>
                </p>
              )}
              <div className="mt-3 grid grid-cols-3 gap-2">
                {previews.map((src, i) => (
                  <div key={src} className="relative">
                    <img src={src} alt="" className="h-24 w-full rounded-lg object-cover" />
                    <button type="button" className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white" onClick={() => setPhotos(photos.filter((_, j) => j !== i))} aria-label="Remove photo">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-6 lg:grid-cols-3">
            {/* isolate: Leaflet's z-indexes (400-1000) stay inside the map instead of covering the sticky bar. */}
            <div className="isolate lg:col-span-2">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-sm text-ink-500">Click on the map to pin the exact spot.</span>
                <button type="button" className="btn-secondary shrink-0 px-3 py-1.5 text-xs" onClick={useMyLocation}>
                  <Crosshair className="h-4 w-4" /> Use my location
                </button>
              </div>
              <MapPicker center={meta.mapCenter} value={form.location} onChange={(p) => setLoc({ ...p, ward: nearestWard(meta.wards, p) })} />
            </div>
            <div className="space-y-4">
              <div>
                <label className="label" htmlFor="ward">Ward</label>
                <select id="ward" className="input" value={form.location.ward} onChange={(e) => setLoc({ ward: e.target.value })}>
                  <option value="">Select ward…</option>
                  {meta.wards.map((w) => (
                    <option key={w.name}>{w.name}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-ink-500">Detected from the pin; change it if needed. Location decides the jurisdiction.</p>
              </div>
              <div>
                <label className="label" htmlFor="addr">Landmark / address</label>
                <input id="addr" className="input" placeholder="e.g. Opposite City Montessori School" value={form.location.address} onChange={(e) => setLoc({ address: e.target.value })} />
              </div>
              {form.location.lat != null && (
                <p className="text-xs text-ink-500">
                  Pinned at {form.location.lat.toFixed(5)}, {form.location.lng.toFixed(5)}
                </p>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <ReviewSection title="Service" onEdit={() => setStep(0)}>
                <Row k="Service" v={`${cat?.label}${form.subType ? ` · ${form.subType}` : ''}`} />
                <Row k="Facility" v={services?.items?.find((s) => s._id === form.service)?.name || 'Not specified'} />
              </ReviewSection>
              <ReviewSection title="Details" onEdit={() => setStep(1)}>
                <Row k="Title" v={form.title} />
                <Row k="Description" v={form.description} />
                <Row
                  k="Severity"
                  v={<span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${SEVERITY_META[form.severity].cls}`}>{SEVERITY_META[form.severity].label}</span>}
                />
                <Row
                  k="Photos"
                  v={
                    previews.length ? (
                      <div className="grid grid-cols-3 gap-2">
                        {previews.map((src) => (
                          <img key={src} src={src} alt="Attached evidence" className="h-16 w-full rounded-md object-cover" />
                        ))}
                      </div>
                    ) : (
                      'None attached'
                    )
                  }
                />
              </ReviewSection>
              <ReviewSection title="Location" onEdit={() => setStep(2)}>
                <Row k="Place" v={[form.location.address, form.location.ward, meta.district].filter(Boolean).join(', ')} />
                {form.location.lat != null && (
                  <div className="isolate mt-2 overflow-hidden rounded-lg">
                    <PointMap point={form.location} height={160} />
                  </div>
                )}
              </ReviewSection>
            </div>
            <div className="h-fit rounded-xl bg-brand-50 p-5 text-sm text-brand-900">
              <p className="font-semibold">What happens next</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>You get a complaint code immediately.</li>
                <li>The engine maps it to the right department using the service type.</li>
                <li>Your ward decides the responsible officer.</li>
                <li>Severity sets the deadline. If it is missed, the complaint escalates to a senior authority.</li>
                <li>You are notified at every status change and can rate the resolution.</li>
              </ol>
            </div>
          </div>
        )}

        {/* Always visible: sticks to the bottom of the screen while the step is taller than the viewport. */}
        <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-8 flex items-center justify-between gap-3 rounded-b-2xl border-t border-slate-200 bg-white/95 px-6 py-4 backdrop-blur">
          <button type="button" className="btn-secondary shrink-0" disabled={step === 0} onClick={() => setStep(step - 1)}>
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <p className="min-w-0 flex-1 text-right text-xs text-ink-500 sm:text-sm" aria-live="polite">
            {canNext ? (step < STEPS.length - 1 ? `Next: ${STEPS[step + 1]}` : 'Check everything, then submit') : missing[step][0]}
          </p>
          {step < STEPS.length - 1 ? (
            <button type="button" className="btn-primary shrink-0" disabled={!canNext} onClick={() => setStep(step + 1)}>
              Next <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button type="button" className="btn-primary shrink-0" disabled={busy} onClick={submit}>
              <Send className="h-4 w-4" /> {busy ? 'Submitting…' : 'Submit complaint'}
            </button>
          )}
        </div>
      </div>
    </Page>
  );
}

function ReviewSection({ title, onEdit, children }) {
  return (
    <section className="rounded-xl border border-slate-200 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">{title}</h3>
        <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={onEdit} aria-label={`Edit ${title.toLowerCase()}`}>
          <Pencil className="h-3.5 w-3.5" /> Edit
        </button>
      </div>
      <dl className="space-y-2 text-sm">{children}</dl>
    </section>
  );
}

function Row({ k, v }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <dt className="text-ink-500">{k}</dt>
      <dd className="col-span-2 whitespace-pre-line break-words font-medium">{v}</dd>
    </div>
  );
}
