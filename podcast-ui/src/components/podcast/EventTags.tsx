import { Button } from '@/components/ui/button';

export const AUDIO_EVENTS = [
  { id: 'laugh', label: '[laugh]', icon: '😄' },
  { id: 'chuckle', label: '[chuckle]', icon: '😅' },
  { id: 'sigh', label: '[sigh]', icon: '😮‍💨' },
  { id: 'gasp', label: '[gasp]', icon: '😯' },
  { id: 'cough', label: '[cough]', icon: '🤧' },
  { id: 'clear_throat', label: '[clear throat]', icon: '🗣️' },
  { id: 'sniff', label: '[sniff]', icon: '👃' },
  { id: 'groan', label: '[groan]', icon: '😖' },
  { id: 'shush', label: '[shush]', icon: '🤫' },
];

const LEGACY_EVENTS = [
  { id: 'pause', label: '[pause]', icon: '⏸️' },
  { id: 'hmm', label: '[hmm]', icon: '🤔' },
  { id: 'applause', label: '[applause]', icon: '👏' },
  { id: 'music', label: '[music]', icon: '🎵' },
  { id: 'transition', label: '[transition]', icon: '↔️' },
];

interface EventTagsProps {
  onInsertTag: (tag: string) => void;
}

export function EventTags({ onInsertTag }: EventTagsProps) {
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        Audio Events
      </h3>
      <div className="flex flex-wrap gap-2">
        {AUDIO_EVENTS.map((event) => (
          <Button
            key={event.id}
            variant="outline"
            size="sm"
            onClick={() => onInsertTag(event.label)}
            className="h-8 text-xs gap-1.5 hover:border-primary/50 hover:bg-primary/5"
          >
            <span>{event.icon}</span>
            <span>{event.label}</span>
          </Button>
        ))}
        {LEGACY_EVENTS.map((event) => (
          <Button
            key={event.id}
            variant="outline"
            size="sm"
            onClick={() => onInsertTag(event.label)}
            className="h-8 text-xs gap-1.5 hover:border-primary/50 hover:bg-primary/5"
          >
            <span>{event.icon}</span>
            <span>{event.label}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
