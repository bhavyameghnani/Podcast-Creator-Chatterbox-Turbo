import { useState, useRef } from 'react';
import { User, Mic, MoreVertical, Play, Trash2, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export interface Speaker {
  id: string;
  name: string;
  voice: string;
  color: string;
  avatar?: string;
  sampleUrl?: string;
}

interface SpeakerCardProps {
  speaker: Speaker;
  onUpdate: (speaker: Speaker) => void;
  onDelete: (id: string) => void;
  isActive?: boolean;
}

const VOICE_OPTIONS = [
  { id: 'alloy', name: 'Alloy', description: 'Neutral, balanced' },
  { id: 'nova', name: 'Nova', description: 'Soft, friendly' },
  { id: 'her', name: 'Her', description: 'Warm female voice' },
  { id: 'ivr', name: 'IVR', description: 'Neutral male IVR' },
];

const COLORS = [
  'bg-primary',
  'bg-accent',
  'bg-success',
  'bg-warning',
  'bg-info',
  'bg-destructive',
];

export function SpeakerCard({ speaker, onUpdate, onDelete, isActive }: SpeakerCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(speaker.name);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleNameSubmit = () => {
    onUpdate({ ...speaker, name });
    setIsEditing(false);
  };

  const handleVoiceChange = (voiceId: string) => {
    onUpdate({ ...speaker, voice: voiceId });
  };

  const handleColorChange = (color: string) => {
    onUpdate({ ...speaker, color });
  };

  const playPreview = async () => {
    const url = speaker.sampleUrl;
    if (!url) {
      // fallback: show toast via DOM if needed
      return;
    }

    try {
      setIsPlaying(true);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.play();
      audio.onended = () => setIsPlaying(false);
      audio.onerror = () => setIsPlaying(false);
    } catch (e) {
      console.error('Audio preview failed', e);
      setIsPlaying(false);
    }
  };

  return (
    <div className={`
      relative p-4 rounded-xl border transition-all duration-300
      ${isActive 
        ? 'bg-card border-primary/50 glow-border' 
        : 'bg-card border-border hover:border-muted-foreground/30'
      }
    `}>
      <div className="flex items-start gap-3">
        {/* Avatar */}
        <div className={`
          relative flex items-center justify-center w-12 h-12 rounded-xl
          ${speaker.color} text-primary-foreground
        `}>
          {speaker.avatar ? (
            <img src={speaker.avatar} alt={speaker.name} className="w-full h-full rounded-xl object-cover" />
          ) : (
            <User className="h-5 w-5" />
          )}
          {isPlaying && (
            <div className="absolute inset-0 rounded-xl border-2 border-primary animate-pulse-glow" />
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          {isEditing ? (
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={handleNameSubmit}
              onKeyDown={(e) => e.key === 'Enter' && handleNameSubmit()}
              autoFocus
              className="w-full bg-transparent border-b border-primary text-foreground font-medium text-sm focus:outline-none"
            />
          ) : (
            <h4 
              className="font-medium text-sm text-foreground truncate cursor-pointer hover:text-primary transition-colors"
              onClick={() => setIsEditing(true)}
            >
              {speaker.name}
            </h4>
          )}
          
          <div className="flex items-center gap-2 mt-1">
            <Mic className="h-3 w-3 text-muted-foreground" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                  {VOICE_OPTIONS.find(v => v.id === speaker.voice)?.name || 'Default'}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48">
                {VOICE_OPTIONS.map((voice) => (
                  <DropdownMenuItem
                    key={voice.id}
                    onClick={() => handleVoiceChange(voice.id)}
                    className={speaker.voice === voice.id ? 'bg-secondary' : ''}
                  >
                    <div className="flex flex-col">
                      <span className="text-sm">{voice.name}</span>
                      <span className="text-xs text-muted-foreground">{voice.description}</span>
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={playPreview}
            disabled={isPlaying}
          >
            {isPlaying ? (
              <Volume2 className="h-4 w-4 text-primary animate-pulse" />
            ) : (
              <Play className="h-4 w-4" />
            )}
          </Button>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setIsEditing(true)}>
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem>
                <div className="flex gap-1">
                  {COLORS.map((color) => (
                    <button
                      key={color}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleColorChange(color);
                      }}
                      className={`w-4 h-4 rounded-full ${color} ${speaker.color === color ? 'ring-2 ring-offset-2 ring-offset-popover ring-foreground' : ''}`}
                    />
                  ))}
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => onDelete(speaker.id)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}
