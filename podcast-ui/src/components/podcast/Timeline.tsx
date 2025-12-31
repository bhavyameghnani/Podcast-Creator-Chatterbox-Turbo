import type { Segment } from './ConversationSegment';
import type { Speaker } from './SpeakerCard';

interface TimelineProps {
  segments: Segment[];
  speakers: Speaker[];
}

export function Timeline({ segments, speakers }: TimelineProps) {
  const totalDuration = segments.reduce((acc, seg) => {
    const words = seg.content.split(' ').length;
    return acc + Math.max(1, Math.ceil(words / 2.5));
  }, 0);

  if (segments.length === 0) {
    return (
      <div className="h-16 flex items-center justify-center text-muted-foreground text-sm">
        Add segments to see timeline preview
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Timeline Preview</span>
        <span>~{totalDuration}s total</span>
      </div>
      
      <div className="relative h-12 rounded-lg bg-secondary overflow-hidden">
        <div className="absolute inset-0 flex">
          {segments.map((segment, index) => {
            const speaker = speakers.find(s => s.id === segment.speakerId);
            const words = segment.content.split(' ').length;
            const duration = Math.max(1, Math.ceil(words / 2.5));
            const width = (duration / totalDuration) * 100;
            
            return (
              <div
                key={segment.id}
                className={`
                  relative h-full flex items-center justify-center overflow-hidden
                  ${speaker?.color || 'bg-muted'} 
                  ${index > 0 ? 'border-l border-background/20' : ''}
                  transition-all duration-300 hover:brightness-110
                `}
                style={{ width: `${width}%` }}
                title={`${speaker?.name}: ${segment.content.slice(0, 50)}...`}
              >
                {width > 8 && (
                  <span className="text-[10px] font-medium text-primary-foreground truncate px-1">
                    {speaker?.name?.charAt(0)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        
        {/* Time markers */}
        <div className="absolute bottom-0 left-0 right-0 h-4 flex items-end pointer-events-none">
          {[0, 25, 50, 75, 100].map((percent) => (
            <div
              key={percent}
              className="absolute bottom-0 h-2 w-px bg-background/30"
              style={{ left: `${percent}%` }}
            />
          ))}
        </div>
      </div>
      
      {/* Legend */}
      <div className="flex flex-wrap gap-3">
        {speakers.map((speaker) => (
          <div key={speaker.id} className="flex items-center gap-1.5">
            <div className={`w-2.5 h-2.5 rounded-full ${speaker.color}`} />
            <span className="text-xs text-muted-foreground">{speaker.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
