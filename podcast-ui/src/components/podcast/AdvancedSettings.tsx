import { useState } from 'react';
import { ChevronDown, Settings, Volume2, Gauge, Music } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

interface AdvancedSettingsProps {
  settings: {
    speed: number;
    pitch: number;
    stability: number;
    backgroundMusic: boolean;
    musicTrack: string;
    autoEnhance: boolean;
    format: string;
  };
  onSettingsChange: (settings: any) => void;
}

const MUSIC_TRACKS = [
  { id: 'none', label: 'None' },
  { id: 'ambient', label: 'Ambient' },
  { id: 'upbeat', label: 'Upbeat' },
  { id: 'corporate', label: 'Corporate' },
  { id: 'chill', label: 'Lo-fi Chill' },
  { id: 'dramatic', label: 'Dramatic' },
];

const FORMATS = [
  { id: 'mp3', label: 'MP3 (Recommended)' },
  { id: 'wav', label: 'WAV (Lossless)' },
  { id: 'ogg', label: 'OGG' },
  { id: 'm4a', label: 'M4A' },
];

export function AdvancedSettings({ settings, onSettingsChange }: AdvancedSettingsProps) {
  const [isOpen, setIsOpen] = useState(false);

  const updateSetting = (key: string, value: any) => {
    onSettingsChange({ ...settings, [key]: value });
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger className="flex items-center justify-between w-full p-4 rounded-xl bg-card border border-border hover:border-muted-foreground/30 transition-colors">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-secondary">
            <Settings className="h-4 w-4 text-muted-foreground" />
          </div>
          <span className="font-medium text-sm">Advanced Settings</span>
        </div>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </CollapsibleTrigger>
      
      <CollapsibleContent className="mt-3">
        <div className="p-5 rounded-xl bg-card border border-border space-y-6">
          {/* Voice Settings */}
          <div className="space-y-4">
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Volume2 className="h-3.5 w-3.5" />
              Voice Settings
            </h4>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Speed</Label>
                  <span className="text-xs text-muted-foreground">{settings.speed}x</span>
                </div>
                <Slider
                  value={[settings.speed]}
                  min={0.5}
                  max={2}
                  step={0.1}
                  onValueChange={([value]) => updateSetting('speed', value)}
                  className="w-full"
                />
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Pitch</Label>
                  <span className="text-xs text-muted-foreground">{settings.pitch > 0 ? '+' : ''}{settings.pitch}</span>
                </div>
                <Slider
                  value={[settings.pitch]}
                  min={-10}
                  max={10}
                  step={1}
                  onValueChange={([value]) => updateSetting('pitch', value)}
                  className="w-full"
                />
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Stability</Label>
                  <span className="text-xs text-muted-foreground">{settings.stability}%</span>
                </div>
                <Slider
                  value={[settings.stability]}
                  min={0}
                  max={100}
                  step={5}
                  onValueChange={([value]) => updateSetting('stability', value)}
                  className="w-full"
                />
              </div>
            </div>
          </div>
          
          {/* Background Music */}
          <div className="space-y-4">
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Music className="h-3.5 w-3.5" />
              Background Music
            </h4>
            
            <div className="flex items-center justify-between">
              <Label className="text-sm">Enable Background Music</Label>
              <Switch
                checked={settings.backgroundMusic}
                onCheckedChange={(checked) => updateSetting('backgroundMusic', checked)}
              />
            </div>
            
            {settings.backgroundMusic && (
              <Select
                value={settings.musicTrack}
                onValueChange={(value) => updateSetting('musicTrack', value)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select track" />
                </SelectTrigger>
                <SelectContent>
                  {MUSIC_TRACKS.map((track) => (
                    <SelectItem key={track.id} value={track.id}>
                      {track.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          
          {/* Output */}
          <div className="space-y-4">
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
              <Gauge className="h-3.5 w-3.5" />
              Output
            </h4>
            
            <div className="flex items-center justify-between">
              <Label className="text-sm">AI Enhancement</Label>
              <Switch
                checked={settings.autoEnhance}
                onCheckedChange={(checked) => updateSetting('autoEnhance', checked)}
              />
            </div>
            
            <Select
              value={settings.format}
              onValueChange={(value) => updateSetting('format', value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select format" />
              </SelectTrigger>
              <SelectContent>
                {FORMATS.map((format) => (
                  <SelectItem key={format.id} value={format.id}>
                    {format.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
