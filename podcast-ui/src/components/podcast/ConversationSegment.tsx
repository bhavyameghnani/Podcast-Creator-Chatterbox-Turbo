import { useState, useRef } from 'react';
import { GripVertical, Trash2, Sparkles, Volume2, Pause, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import type { Speaker } from './SpeakerCard';
import { AUDIO_EVENTS } from './EventTags';

export interface Segment {
  id: string;
  speakerId: string;
  content: string;
  duration?: number;
}

interface ConversationSegmentProps {
  segment: Segment;
  speaker: Speaker | undefined;
  index: number;
  onUpdate: (segment: Segment) => void;
  onDelete: (id: string) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  isDragging?: boolean;
}

export function ConversationSegment({
  segment,
  speaker,
  index,
  onUpdate,
  onDelete,
  onDragStart,
  onDragEnd,
  isDragging,
}: ConversationSegmentProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const handleContentChange = (content: string) => {
    onUpdate({ ...segment, content });
  };

  const insertTag = (tag: string) => {
    const el = textareaRef.current;
    const cur = segment.content || '';
    if (el) {
      const start = el.selectionStart ?? cur.length;
      const end = el.selectionEnd ?? cur.length;
      const before = cur.slice(0, start);
      const after = cur.slice(end);
      // Ensure spacing around tag
      const left = before && !before.endsWith(' ') ? before + ' ' : before;
      const right = after && !after.startsWith(' ') ? ' ' + after : after;
      const newContent = left + tag + right;
      onUpdate({ ...segment, content: newContent });

      // Restore focus and set caret after inserted tag
      requestAnimationFrame(() => {
        el.focus();
        const pos = (left + tag).length;
        el.setSelectionRange(pos, pos);
      });
    } else {
      // Fallback: append
      const newContent = (cur ? cur + ' ' : '') + tag;
      onUpdate({ ...segment, content: newContent });
    }
  };

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
    if (!isPlaying) {
      // Simulate playback
      setTimeout(() => setIsPlaying(false), 3000);
    }
  };

  const estimatedDuration = Math.max(1, Math.ceil(segment.content.split(' ').length / 2.5));

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`
        group relative flex gap-3 p-4 rounded-xl border transition-all duration-200
        ${isDragging ? 'opacity-50 scale-[0.98]' : 'opacity-100'}
        ${isFocused ? 'bg-card border-primary/30 glow-border' : 'bg-card/50 border-border hover:border-muted-foreground/30'}
      `}
    >
      {/* Drag Handle */}
      <div 
        className="flex items-center cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <GripVertical className="h-5 w-5 text-muted-foreground" />
      </div>

      {/* Speaker Indicator */}
      <div className="flex flex-col items-center gap-2 shrink-0">
        <div className={`w-10 h-10 rounded-xl ${speaker?.color || 'bg-muted'} flex items-center justify-center`}>
          <span className="text-xs font-bold text-primary-foreground">
            {speaker?.name?.charAt(0).toUpperCase() || '?'}
          </span>
        </div>
        <span className="text-[10px] text-muted-foreground font-medium">
          #{index + 1}
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            {speaker?.name || 'Unknown Speaker'}
          </span>
          <span className="text-[10px] text-muted-foreground">
            ~{estimatedDuration}s
          </span>
        </div>
        
        <Textarea
          ref={textareaRef}
          value={segment.content}
          onChange={(e) => handleContentChange(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder="Enter dialogue..."
          className="min-h-[60px] bg-secondary/50 border-0 resize-none text-sm placeholder:text-muted-foreground/50 focus-visible:ring-1 focus-visible:ring-primary/50"
        />
        
        {/* Actions */}
        <div className="flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1.5">
              <Sparkles className="h-3 w-3" />
              Enhance
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1.5">
                  <Tag className="h-3 w-3" />
                  Tags
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="grid grid-cols-3 gap-1 p-2">
                {AUDIO_EVENTS.map((ev) => (
                  <DropdownMenuItem key={ev.id} onClick={() => insertTag(ev.label)} className="text-xs h-8 flex items-center gap-2">
                    <span className="text-sm">{ev.icon}</span>
                    <span>{ev.label}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          
          <div className="flex items-center gap-1">
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-7 w-7"
              onClick={togglePlay}
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5 text-primary" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-7 w-7 hover:text-destructive"
              onClick={() => onDelete(segment.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
