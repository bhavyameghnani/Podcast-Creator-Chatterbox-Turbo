import { useState, useCallback } from 'react';
import { Plus, Mic, FileText, Wand2, Download, Headphones, RotateCcw, Play, Pause } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DocumentUpload } from '@/components/podcast/DocumentUpload';
import { SpeakerCard, type Speaker } from '@/components/podcast/SpeakerCard';
import { ConversationSegment, type Segment } from '@/components/podcast/ConversationSegment';
import { Timeline } from '@/components/podcast/Timeline';
import { EventTags } from '@/components/podcast/EventTags';
import { AdvancedSettings } from '@/components/podcast/AdvancedSettings';
import { GenerateButton } from '@/components/podcast/GenerateButton';
import { useToast } from '@/hooks/use-toast';

const DEFAULT_SPEAKERS: Speaker[] = [
  { id: '1', name: 'Host', voice: 'alloy', color: 'bg-primary', avatar: undefined, sampleUrl: 'https://storage.googleapis.com/chatterbox-demo-samples/samples/chef_stewie.wav' },
  { id: '2', name: 'Guest', voice: 'nova', color: 'bg-accent', avatar: undefined, sampleUrl: 'https://storage.googleapis.com/chatterbox-demo-samples/turbo/2.wav' },
  { id: '3', name: 'Her', voice: 'her', color: 'bg-success', avatar: undefined, sampleUrl: 'https://storage.googleapis.com/chatterbox-demo-samples/turbo/her_prompt.wav' },
  { id: '4', name: 'IVR', voice: 'ivr', color: 'bg-warning', avatar: undefined, sampleUrl: 'https://storage.googleapis.com/chatterbox-demo-samples/turbo/ivr_male_01_prompt.wav' },
];

const DEFAULT_SEGMENTS: Segment[] = [
  { id: '1', speakerId: '1', content: "Welcome to today's podcast! I'm excited to have you here with us." },
  { id: '2', speakerId: '2', content: "Thanks for having me! It's great to be here and share my insights." },
  { id: '3', speakerId: '1', content: "Let's dive right in. Tell us about your recent project." },
];

export default function Index() {
  const { toast } = useToast();
  const [speakers, setSpeakers] = useState<Speaker[]>(DEFAULT_SPEAKERS);
  const [segments, setSegments] = useState<Segment[]>(DEFAULT_SEGMENTS);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [draggedSegmentId, setDraggedSegmentId] = useState<string | null>(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [settings, setSettings] = useState({
    speed: 1,
    pitch: 0,
    stability: 75,
    backgroundMusic: false,
    musicTrack: 'ambient',
    autoEnhance: true,
    format: 'mp3',
  });

  // Use default sample reference audio URLs (no upload required)
  const DEFAULT_HOST_URL = 'https://storage.googleapis.com/chatterbox-demo-samples/samples/chef_stewie.wav';
  const DEFAULT_SPEAKER_URL = 'https://storage.googleapis.com/chatterbox-demo-samples/turbo/2.wav';

  const [hostSpeakerId, setHostSpeakerId] = useState<string | null>(speakers[0]?.id ?? null);
  const [guestSpeakerId, setGuestSpeakerId] = useState<string | null>(speakers[1]?.id ?? speakers[0]?.id ?? null);
  const [audioSrc, setAudioSrc] = useState<string | null>(null);

  const getSampleUrlForSpeaker = (id?: string | null) => {
    const sp = speakers.find(s => s.id === id);
    return sp?.sampleUrl ?? DEFAULT_SPEAKER_URL;
  };


  // Speaker management
  const addSpeaker = () => {
    if (speakers.length >= 4) {
      toast({
        title: 'Max speakers reached',
        description: 'You can add up to 4 speakers only.',
        variant: 'destructive',
      });
      return;
    }

    const newSpeaker: Speaker = {
      id: Date.now().toString(),
      name: `Speaker ${speakers.length + 1}`,
      voice: 'echo',
      color: ['bg-primary', 'bg-accent', 'bg-success', 'bg-warning'][speakers.length % 4],
    };
    setSpeakers([...speakers, newSpeaker]);
  };

  const updateSpeaker = (updated: Speaker) => {
    setSpeakers(speakers.map(s => s.id === updated.id ? updated : s));
  };

  const deleteSpeaker = (id: string) => {
    if (speakers.length <= 1) {
      toast({
        title: "Cannot delete",
        description: "You need at least one speaker.",
        variant: "destructive",
      });
      return;
    }
    setSpeakers(speakers.filter(s => s.id !== id));
    setSegments(segments.filter(seg => seg.speakerId !== id));
  };

  // Segment management
  const addSegment = (speakerId?: string) => {
    const targetSpeakerId = speakerId || activeSpeakerId || speakers[0]?.id;
    if (!targetSpeakerId) return;
    
    const newSegment: Segment = {
      id: Date.now().toString(),
      speakerId: targetSpeakerId,
      content: '',
    };
    setSegments([...segments, newSegment]);
  };

  const updateSegment = (updated: Segment) => {
    setSegments(segments.map(s => s.id === updated.id ? updated : s));
  };

  const deleteSegment = (id: string) => {
    setSegments(segments.filter(s => s.id !== id));
  };

  const handleDragStart = (segmentId: string) => {
    setDraggedSegmentId(segmentId);
  };

  const handleDragEnd = () => {
    setDraggedSegmentId(null);
  };

  // Document upload handler
  const handleDocumentUpload = (content: string, fileName: string) => {
    toast({
      title: "Document uploaded",
      description: `"${fileName}" ready for AI script generation.`,
    });
  };

  // Insert event tag
  const handleInsertTag = (tag: string) => {
    toast({
      title: "Tag copied",
      description: `"${tag}" - Paste this into any segment.`,
    });
  };

  // Generate podcast -> call FastAPI /generate_podcast
  const handleGenerate = async () => {
    if (segments.length === 0) {
      toast({ title: 'No segments', description: 'Please add at least one segment to generate', variant: 'destructive' });
      return;
    }

    // We use the ordered `segments` array and map speakers to reference URLs; no per-role selection is required
    // Limit total segments to a reasonable amount to avoid excessive generation cost
    const MAX_SEGMENTS = 50;
    if (segments.length > MAX_SEGMENTS) {
      toast({ title: 'Too many segments', description: `Please limit to ${MAX_SEGMENTS} segments`, variant: 'destructive' });
      return;
    }

    // Build form data
    const form = new FormData();

    // Send the full ordered list of segments and the speaker->sampleUrl mapping
    const segmentsPayload = segments.map(s => ({ speakerId: s.speakerId, content: s.content })).filter(s => s.content && s.content.trim());
    const speakerUrls: Record<string, string> = {};
    speakers.forEach(sp => { if (sp.sampleUrl) speakerUrls[sp.id] = sp.sampleUrl; });

    form.append('segments', JSON.stringify(segmentsPayload));
    form.append('speaker_ref_urls', JSON.stringify(speakerUrls));

    // You can extend these to map to UI settings (temperature, seed, etc.) if needed
    form.append('temperature', String(0.8));
    form.append('seed_num', String(0));
    form.append('min_p', String(0.0));
    form.append('top_p', String(0.95));
    form.append('top_k', String(1000));
    form.append('repetition_penalty', String(1.2));
    form.append('norm_loudness', String(true));

    try {
      toast({ title: 'Generating...', description: 'Sending request to the backend. This may take a while.' });

      const resp = await fetch('http://localhost:8000/generate_podcast', {
        method: 'POST',
        body: form,
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ detail: 'Unknown error' }));
        toast({ title: 'Generation failed', description: err.detail || 'Server error', variant: 'destructive' });
        return;
      }

      // Read audio blob
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      setAudioSrc(url);

      const xmsg = resp.headers.get('x-message') || 'Podcast generated';
      toast({ title: 'Success', description: xmsg });

      // Auto-play the resulting audio
      const audio = new Audio(url);
      audio.play();

    } catch (e) {
      console.error(e);
      toast({ title: 'Error', description: 'Failed to connect to API', variant: 'destructive' });
    }
  };

  // Toggle preview
  const togglePreview = async () => {
    const playing = !isPreviewPlaying;
    setIsPreviewPlaying(playing);

    if (playing) {
      // Play a short preview: sequentially play each speaker's sample for 1.8s (or until ended)
      const sampleUrls = speakers.map(s => s.sampleUrl).filter(Boolean) as string[];
      if (sampleUrls.length === 0) {
        setTimeout(() => setIsPreviewPlaying(false), 2000);
        return;
      }

      let idx = 0;
      const playNext = () => {
        if (!sampleUrls[idx]) {
          setIsPreviewPlaying(false);
          return;
        }
        const a = new Audio(sampleUrls[idx]);
        a.play();
        const t = setTimeout(() => {
          a.pause();
          idx += 1;
          if (idx < sampleUrls.length) {
            playNext();
          } else {
            setIsPreviewPlaying(false);
          }
        }, 1800);
        a.onended = () => {
          clearTimeout(t);
          idx += 1;
          if (idx < sampleUrls.length) {
            playNext();
          } else {
            setIsPreviewPlaying(false);
          }
        };
        a.onerror = () => {
          clearTimeout(t);
          idx += 1;
          if (idx < sampleUrls.length) {
            playNext();
          } else {
            setIsPreviewPlaying(false);
          }
        };
      };

      playNext();
    }
  };

  // Reset all
  const resetAll = () => {
    setSpeakers(DEFAULT_SPEAKERS);
    setSegments(DEFAULT_SEGMENTS);
    toast({
      title: "Reset complete",
      description: "All settings have been restored to defaults.",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Ambient glow effect */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <header className="mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-2xl bg-gradient-to-br from-primary to-accent shadow-lg shadow-primary/25">
                <Mic className="h-8 w-8 text-primary-foreground" />
              </div>
              <div>
                <h1 className="font-display text-3xl font-bold gradient-text">
                  Podcast Creator (Chatterbox Turbo Model)
                </h1>
                <p className="text-muted-foreground text-sm mt-0.5">
                  Create AI-powered podcasts with multiple speakers
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={resetAll} className="gap-2">
                <RotateCcw className="h-4 w-4" />
                Reset
              </Button>
              <Button variant="outline" size="sm" className="gap-2">
                <Download className="h-4 w-4" />
                Export
              </Button>
            </div>
          </div>
        </header>

        <div className="grid lg:grid-cols-[1fr,380px] gap-6">
          {/* Main content */}
          <div className="space-y-6">
            {/* Document Upload */}
            <section className="p-5 rounded-2xl bg-card border border-border animate-fade-in">
              <DocumentUpload onDocumentUpload={handleDocumentUpload} />
            </section>

            {/* Speakers */}
            <section className="p-5 rounded-2xl bg-card border border-border animate-fade-in" style={{ animationDelay: '0.1s' }}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Headphones className="h-4 w-4 text-primary" />
                  <h2 className="font-display text-lg font-semibold">Speakers</h2>
                  <span className="text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
                    {speakers.length}
                  </span>
                </div>
                <Button variant="outline" size="sm" onClick={addSpeaker} className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  Add Speaker
                </Button>
              </div>
              
              <div className="grid sm:grid-cols-2 gap-3">
                {speakers.map((speaker) => (
                  <SpeakerCard
                    key={speaker.id}
                    speaker={speaker}
                    onUpdate={updateSpeaker}
                    onDelete={deleteSpeaker}
                    isActive={activeSpeakerId === speaker.id}
                  />
                ))}
              </div>
            </section>

            {/* Conversation Builder */}
            <section className="p-5 rounded-2xl bg-card border border-border animate-fade-in" style={{ animationDelay: '0.2s' }}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  <h2 className="font-display text-lg font-semibold">Conversation</h2>
                  <span className="text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
                    {segments.length} segments
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <Wand2 className="h-4 w-4" />
                    AI Generate
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => addSegment()} className="gap-1.5">
                    <Plus className="h-4 w-4" />
                    Add Segment
                  </Button>
                </div>
              </div>

              <div className="space-y-3 mb-4">
                {segments.map((segment, index) => (
                  <ConversationSegment
                    key={segment.id}
                    segment={segment}
                    speaker={speakers.find(s => s.id === segment.speakerId)}
                    index={index}
                    onUpdate={updateSegment}
                    onDelete={deleteSegment}
                    onDragStart={() => handleDragStart(segment.id)}
                    onDragEnd={handleDragEnd}
                    isDragging={draggedSegmentId === segment.id}
                  />
                ))}
              </div>

              {/* Quick add buttons */}
              <div className="flex flex-wrap gap-2 pt-3 border-t border-border">
                {speakers.map((speaker) => (
                  <Button
                    key={speaker.id}
                    variant="ghost"
                    size="sm"
                    onClick={() => addSegment(speaker.id)}
                    className="gap-1.5"
                  >
                    <div className={`w-2.5 h-2.5 rounded-full ${speaker.color}`} />
                    Add {speaker.name}
                  </Button>
                ))}
              </div>
            </section>

            {/* Event Tags */}
            {/* <section className="p-5 rounded-2xl bg-card border border-border animate-fade-in" style={{ animationDelay: '0.3s' }}>
              <EventTags onInsertTag={handleInsertTag} />
            </section> */}
          </div>

          {/* Sidebar */}
          <aside className="space-y-6">
            {/* Timeline Preview */}
            <section className="p-5 rounded-2xl bg-card border border-border animate-slide-in-right">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-sm font-semibold">Preview</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={togglePreview}
                  className="gap-1.5"
                >
                  {isPreviewPlaying ? (
                    <>
                      <Pause className="h-4 w-4" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      Play
                    </>
                  )}
                </Button>
              </div>
              
              {/* Waveform visualization */}
              <div className="flex items-center justify-center gap-0.5 h-16 mb-4">
                {Array.from({ length: 40 }).map((_, i) => (
                  <div
                    key={i}
                    className={`w-1 rounded-full bg-primary/40 waveform-bar ${isPreviewPlaying ? '' : 'animation-paused'}`}
                    style={{
                      height: `${Math.random() * 60 + 20}%`,
                      animationDelay: `${i * 0.05}s`,
                    }}
                  />
                ))}
              </div>
              
              <Timeline segments={segments} speakers={speakers} />
            </section>

            {/* Advanced Settings */}
            <div className="animate-slide-in-right" style={{ animationDelay: '0.1s' }}>
              <AdvancedSettings settings={settings} onSettingsChange={setSettings} />
            </div>

            {/* Reference audio and Generate Button */}
            <div className="animate-slide-in-right" style={{ animationDelay: '0.2s' }}>
              <div className="space-y-3 p-4 rounded-xl bg-card border border-border">
                    {/* Reference audio previews removed as per request */}

                <div className="flex gap-2 mt-3">
                  <select value={hostSpeakerId ?? ''} onChange={(e) => setHostSpeakerId(e.target.value)} className="flex-1 p-2 rounded border">
                    {speakers.map(s => <option key={s.id} value={s.id}>{s.name} (Host)</option>)}
                  </select>
                  <select value={guestSpeakerId ?? ''} onChange={(e) => setGuestSpeakerId(e.target.value)} className="flex-1 p-2 rounded border">
                    {speakers.map(s => <option key={s.id} value={s.id}>{s.name} (Guest)</option>)}
                  </select>
                </div>

                <div className="mt-3">
                  <GenerateButton
                    disabled={segments.length === 0 || speakers.length === 0}
                    onGenerate={handleGenerate}
                    segmentCount={segments.length}
                  />
                </div>

                {audioSrc && (
                  <div className="mt-3">
                    <audio controls src={audioSrc} className="w-full" />
                  </div>
                )}
              </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3 animate-slide-in-right" style={{ animationDelay: '0.3s' }}>
              <div className="p-4 rounded-xl bg-card border border-border">
                <p className="text-2xl font-display font-bold gradient-text">
                  {segments.reduce((acc, seg) => acc + Math.max(1, Math.ceil(seg.content.split(' ').length / 2.5)), 0)}s
                </p>
                <p className="text-xs text-muted-foreground">Est. Duration</p>
              </div>
              <div className="p-4 rounded-xl bg-card border border-border">
                <p className="text-2xl font-display font-bold gradient-text">
                  {segments.reduce((acc, seg) => acc + seg.content.split(' ').length, 0)}
                </p>
                <p className="text-xs text-muted-foreground">Total Words</p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
