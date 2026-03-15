'use client';
import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Upload, X, ChevronRight, ChevronLeft } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { getApiClient } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Step = 1 | 2 | 3 | 4;

const BODY_LOCATIONS = [
  'neck','chest','arm_upper','arm_lower','wrist','hand',
  'back_upper','back_lower','ribs','stomach','hip',
  'thigh','knee','calf','ankle','foot','head','face','other',
];
const STYLES = [
  'traditional','neo_traditional','japanese','blackwork',
  'realism','watercolor','geometric','tribal','new_school','illustrative','fine_line','other',
];
const COLOR_TYPES = ['black_grey','color','mixed'];
const VISIBILITIES = ['public','followers','private'];

function label(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function NewTattooPage() {
  const router = useRouter();
  const { getToken } = useAuth();
  const [step, setStep] = useState<Step>(1);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [artistName, setArtistName] = useState('');
  const [studioName, setStudioName] = useState('');
  const [sessionDate, setSessionDate] = useState('');
  const [bodyLocation, setBodyLocation] = useState('');
  const [style, setStyle] = useState('');
  const [colorType, setColorType] = useState('black_grey');
  const [tags, setTags] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState('public');

  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFiles(newFiles: FileList | null) {
    if (!newFiles) return;
    const arr = Array.from(newFiles).slice(0, 5 - files.length);
    setFiles((prev) => [...prev, ...arr]);
    arr.forEach((f) => {
      const url = URL.createObjectURL(f);
      setPreviews((prev) => [...prev, url]);
    });
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit() {
    if (!bodyLocation || !style || !colorType || files.length === 0) {
      setError('Please complete all required fields');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const api = getApiClient(getToken);
      const storagePaths: string[] = [];

      for (const file of files) {
        const { data: presign } = await api.uploads.presign({
          bucket: 'tattoo-images',
          filename: file.name,
          contentType: file.type,
        });
        await fetch(presign.upload_url, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
        storagePaths.push(presign.storage_path);
      }

      await api.tattoos.create({
        artist_name: artistName || undefined,
        studio_name: studioName || undefined,
        session_date: sessionDate || undefined,
        body_location: bodyLocation,
        style,
        color_type: colorType,
        visibility,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        description: description || undefined,
        cover_image_storage_path: storagePaths[0],
        image_storage_paths: storagePaths,
      });

      router.push('/feed');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post tattoo');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-bold text-white mb-2">Post a Tattoo</h1>

      {/* Progress */}
      <div className="flex gap-1.5 mb-8">
        {[1,2,3,4].map((s) => (
          <div key={s} className={cn('h-1 flex-1 rounded-full transition-colors', step >= s ? 'bg-accent' : 'bg-surface-2')} />
        ))}
      </div>

      {/* Step 1: Images */}
      {step === 1 && (
        <div>
          <h2 className="text-lg font-semibold text-white mb-4">Upload Photos</h2>
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
            className="border-2 border-dashed border-border rounded-2xl p-8 text-center cursor-pointer hover:border-accent/50 transition-colors"
          >
            <Upload className="h-8 w-8 text-muted mx-auto mb-3" />
            <p className="text-white font-medium">Drop photos here or click to upload</p>
            <p className="text-muted text-sm mt-1">Up to 5 photos • JPG, PNG, WEBP</p>
            <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
          </div>

          {previews.length > 0 && (
            <div className="grid grid-cols-3 gap-2 mt-4">
              {previews.map((url, i) => (
                <div key={i} className="relative aspect-square rounded-xl overflow-hidden">
                  <Image src={url} alt="" fill className="object-cover" />
                  <button onClick={() => removeFile(i)} className="absolute top-1 right-1 p-0.5 bg-black/70 rounded-full text-white hover:bg-black">
                    <X className="h-3.5 w-3.5" />
                  </button>
                  {i === 0 && <span className="absolute bottom-1 left-1 text-xs bg-accent text-black px-1.5 py-0.5 rounded font-medium">Cover</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Artist info */}
      {step === 2 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white mb-2">Artist Info</h2>
          <Input label="Artist name" value={artistName} onChange={(e) => setArtistName(e.target.value)} placeholder="e.g. Rei Tanaka" />
          <Input label="Studio name" value={studioName} onChange={(e) => setStudioName(e.target.value)} placeholder="e.g. Sakura Ink Studio" />
          <Input label="Session date" type="date" value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} />
        </div>
      )}

      {/* Step 3: Tattoo details */}
      {step === 3 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white mb-2">Tattoo Details</h2>

          <div>
            <p className="text-sm font-medium text-white mb-2">Body Location *</p>
            <div className="grid grid-cols-3 gap-1.5">
              {BODY_LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  onClick={() => setBodyLocation(loc)}
                  className={cn(
                    'py-2 px-2 rounded-lg text-xs font-medium border transition-colors',
                    bodyLocation === loc ? 'border-accent bg-accent/10 text-accent' : 'border-border text-muted hover:text-white'
                  )}
                >
                  {label(loc)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-white mb-2">Style *</p>
            <div className="grid grid-cols-3 gap-1.5">
              {STYLES.map((s) => (
                <button
                  key={s}
                  onClick={() => setStyle(s)}
                  className={cn(
                    'py-2 px-2 rounded-lg text-xs font-medium border transition-colors',
                    style === s ? 'border-accent bg-accent/10 text-accent' : 'border-border text-muted hover:text-white'
                  )}
                >
                  {label(s)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-white mb-2">Color *</p>
            <div className="flex gap-2">
              {COLOR_TYPES.map((c) => (
                <button
                  key={c}
                  onClick={() => setColorType(c)}
                  className={cn(
                    'flex-1 py-2 rounded-lg text-sm font-medium border transition-colors',
                    colorType === c ? 'border-accent bg-accent/10 text-accent' : 'border-border text-muted hover:text-white'
                  )}
                >
                  {label(c)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Tags, description, visibility */}
      {step === 4 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-white mb-2">Final Details</h2>
          <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Tell the story of this tattoo..." rows={4} />
          <Input label="Tags (comma separated)" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="dragon, sleeve, japanese" />
          <div>
            <p className="text-sm font-medium text-white mb-2">Visibility</p>
            <div className="flex gap-2">
              {VISIBILITIES.map((v) => (
                <button
                  key={v}
                  onClick={() => setVisibility(v)}
                  className={cn(
                    'flex-1 py-2 rounded-lg text-sm font-medium border transition-colors',
                    visibility === v ? 'border-accent bg-accent/10 text-accent' : 'border-border text-muted hover:text-white'
                  )}
                >
                  {label(v)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-400 mt-4">{error}</p>}

      {/* Navigation */}
      <div className="flex gap-3 mt-8">
        {step > 1 && (
          <Button variant="outline" onClick={() => setStep((s) => (s - 1) as Step)} className="flex-1">
            <ChevronLeft className="h-4 w-4" />
            Back
          </Button>
        )}
        {step < 4 ? (
          <Button
            onClick={() => {
              if (step === 1 && files.length === 0) { setError('Please add at least one photo'); return; }
              setError(null);
              setStep((s) => (s + 1) as Step);
            }}
            className="flex-1"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button onClick={handleSubmit} isLoading={isSubmitting} className="flex-1">
            Post Tattoo
          </Button>
        )}
      </div>
    </div>
  );
}
