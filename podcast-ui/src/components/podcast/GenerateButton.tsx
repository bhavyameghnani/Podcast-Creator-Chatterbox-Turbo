import { useState } from 'react';
import { Podcast, Loader2, CheckCircle2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface GenerateButtonProps {
  disabled: boolean;
  onGenerate: () => Promise<void>;
  segmentCount: number;
}

export function GenerateButton({ disabled, onGenerate, segmentCount }: GenerateButtonProps) {
  const [status, setStatus] = useState<'idle' | 'generating' | 'complete'>('idle');
  const [progress, setProgress] = useState(0);

  const handleGenerate = async () => {
    setStatus('generating');
    setProgress(0);
    
    // Simulate progress
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 95) {
          clearInterval(interval);
          return prev;
        }
        return prev + Math.random() * 15;
      });
    }, 500);

    try {
      await onGenerate();
      setProgress(100);
      setStatus('complete');
      
      setTimeout(() => {
        setStatus('idle');
        setProgress(0);
      }, 3000);
    } catch {
      setStatus('idle');
      setProgress(0);
    } finally {
      clearInterval(interval);
    }
  };

  if (status === 'generating') {
    return (
      <div className="space-y-3">
        <Button
          disabled
          size="xl"
          className="w-full bg-gradient-to-r from-primary via-accent to-primary bg-[length:200%_100%] animate-[gradient_2s_linear_infinite]"
        >
          <Loader2 className="h-5 w-5 animate-spin" />
          Generating Podcast...
        </Button>
        <div className="space-y-1.5">
          <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground text-center">
            Processing {segmentCount} segments... {Math.round(progress)}%
          </p>
        </div>
      </div>
    );
  }

  if (status === 'complete') {
    return (
      <Button
        size="xl"
        className="w-full bg-success hover:bg-success/90"
      >
        <CheckCircle2 className="h-5 w-5" />
        Podcast Generated Successfully!
      </Button>
    );
  }

  return (
    <Button
      variant="gradient"
      size="xl"
      disabled={disabled}
      onClick={handleGenerate}
      className="w-full group"
    >
      <div className="relative flex items-center gap-2">
        <Podcast className="h-5 w-5 group-hover:animate-float" />
        <span>Generate Podcast</span>
        <Sparkles className="h-4 w-4 opacity-50 group-hover:opacity-100 transition-opacity" />
      </div>
    </Button>
  );
}
