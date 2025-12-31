import { useState, useCallback } from 'react';
import { Upload, FileText, X, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DocumentUploadProps {
  onDocumentUpload: (content: string, fileName: string) => void;
}

export function DocumentUpload({ onDocumentUpload }: DocumentUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<string | null>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file) {
      processFile(file);
    }
  }, []);

  const processFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setUploadedFile(file.name);
      onDocumentUpload(content, file.name);
    };
    reader.readAsText(file);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const clearFile = () => {
    setUploadedFile(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 text-primary" />
        <h3 className="font-display text-sm font-medium text-foreground">Source Document</h3>
        <span className="text-xs text-muted-foreground">(optional)</span>
      </div>
      
      {uploadedFile ? (
        <div className="flex items-center justify-between p-4 rounded-xl bg-secondary border border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <FileText className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{uploadedFile}</p>
              <p className="text-xs text-muted-foreground">Document uploaded</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="glass" size="sm" className="gap-2">
              <Sparkles className="h-3.5 w-3.5" />
              Generate Script
            </Button>
            <Button variant="ghost" size="icon" onClick={clearFile} className="h-8 w-8">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : (
        <label
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`
            relative flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed cursor-pointer
            transition-all duration-300
            ${isDragging 
              ? 'border-primary bg-primary/5 glow-border' 
              : 'border-border hover:border-muted-foreground/50 hover:bg-secondary/50'
            }
          `}
        >
          <input
            type="file"
            accept=".txt,.md,.doc,.docx,.pdf"
            onChange={handleFileInput}
            className="absolute inset-0 opacity-0 cursor-pointer"
          />
          <div className={`p-3 rounded-xl ${isDragging ? 'bg-primary/20' : 'bg-secondary'} mb-3 transition-all duration-300`}>
            <Upload className={`h-6 w-6 ${isDragging ? 'text-primary' : 'text-muted-foreground'}`} />
          </div>
          <p className="text-sm font-medium text-foreground mb-1">
            {isDragging ? 'Drop your file here' : 'Drag & drop or click to upload'}
          </p>
          <p className="text-xs text-muted-foreground">
            Supports TXT, MD, DOC, DOCX, PDF
          </p>
        </label>
      )}
    </div>
  );
}
