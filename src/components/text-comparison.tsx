'use client';

import React, { ChangeEvent, useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, ArrowRight, Upload, Copy, Undo, Redo, Trash2, Download } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';

type DiffLine = {
  type: 'added' | 'deleted' | 'unchanged' | 'modified';
  text?: string;
  leftText?: string;
  rightText?: string;
  leftNum?: number;
  rightNum?: number;
};

const diff = (a: string[], b: string[]): DiffLine[] => {
  const matrix = Array(a.length + 1)
    .fill(0)
    .map(() => Array(b.length + 1).fill(0));

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1] + 1;
      } else {
        matrix[i][j] = Math.max(matrix[i - 1][j], matrix[i][j - 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = a.length;
  let j = b.length;
  let leftNum = a.length;
  let rightNum = b.length;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      result.unshift({ type: 'unchanged', text: a[i - 1], leftNum: leftNum--, rightNum: rightNum-- });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || matrix[i][j - 1] >= matrix[i - 1][j])) {
      result.unshift({ type: 'added', text: b[j - 1], rightNum: rightNum-- });
      j--;
    } else if (i > 0 && (j === 0 || matrix[i][j - 1] < matrix[i - 1][j])) {
      result.unshift({ type: 'deleted', text: a[i - 1], leftNum: leftNum-- });
      i--;
    }
  }

  // Combine consecutive added/deleted lines for side-by-side view
  const finalDiff: DiffLine[] = [];
  let buffer: DiffLine[] = [];

  const flushBuffer = () => {
    if (buffer.length > 0) {
        const leftLines = buffer.filter(l => l.type === 'deleted');
        const rightLines = buffer.filter(l => l.type === 'added');
        const maxLines = Math.max(leftLines.length, rightLines.length);

        for (let k = 0; k < maxLines; k++) {
            finalDiff.push({
                type: 'modified',
                leftText: leftLines[k]?.text,
                rightText: rightLines[k]?.text,
                leftNum: leftLines[k]?.leftNum,
                rightNum: rightLines[k]?.rightNum,
            });
        }
        buffer = [];
    }
  };

  for (const line of result) {
      if (line.type === 'unchanged') {
          flushBuffer();
          finalDiff.push(line);
      } else {
          buffer.push(line);
      }
  }
  flushBuffer();

  return finalDiff;
};

type TextComparisonProps = {
  initialFiles?: { fileA: File | null; fileB: File | null } | null;
};

export default function TextComparison({ initialFiles }: TextComparisonProps) {
  const [history, setHistory] = useState<{fileA: string, fileB: string}[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const fileA = history[historyIndex]?.fileA ?? '';
  const fileB = history[historyIndex]?.fileB ?? '';
  
  const [diffs, setDiffs] = useState<DiffLine[]>([]);
  const [filter, setFilter] = useState<'all' | 'diff'>('all');

  const fileAInputRef = useRef<HTMLInputElement>(null);
  const fileBInputRef = useRef<HTMLInputElement>(null);
  const [fileAName, setFileAName] = useState('file_a.txt');
  const [fileBName, setFileBName] = useState('file_b.txt');

  useEffect(() => {
    const loadFromSession = async () => {
      if (initialFiles) {
        const textA = initialFiles.fileA ? await initialFiles.fileA.text() : '// File does not exist';
        const textB = initialFiles.fileB ? await initialFiles.fileB.text() : '// File does not exist';
        const nameA = initialFiles.fileA ? initialFiles.fileA.name : 'file_a.txt';
        const nameB = initialFiles.fileB ? initialFiles.fileB.name : 'file_b.txt';
        
        setFileAName(nameA);
        setFileBName(nameB);
        const newHistory = [{ fileA: textA, fileB: textB }];
        setHistory(newHistory);
        setHistoryIndex(0);

      } else {
          const storedA = sessionStorage.getItem('textComparisonA');
          const storedB = sessionStorage.getItem('textComparisonB');
          const storedAName = sessionStorage.getItem('textComparisonAName');
          const storedBName = sessionStorage.getItem('textComparisonBName');
          
          const initialHistory = [{
              fileA: storedA || '// Upload or paste File A',
              fileB: storedB || '// Upload or paste File B'
          }];
          setHistory(initialHistory);
          setHistoryIndex(0);
          if(storedAName) setFileAName(storedAName);
          if(storedBName) setFileBName(storedBName);
      }
    };
    loadFromSession();

  }, [initialFiles]);

  useEffect(() => {
    if (fileA) {
        sessionStorage.setItem('textComparisonA', fileA);
        sessionStorage.setItem('textComparisonAName', fileAName);
    }
    if (fileB) {
        sessionStorage.setItem('textComparisonB', fileB);
        sessionStorage.setItem('textComparisonBName', fileBName);
    }
  }, [fileA, fileB, fileAName, fileBName]);

  const updateState = (newA: string, newB: string) => {
    const newHistory = history.slice(0, historyIndex + 1);
    setHistory([...newHistory, {fileA: newA, fileB: newB}]);
    setHistoryIndex(newHistory.length);
  }

  const handleFileAUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const text = await file.text();
      setFileAName(file.name);
      updateState(text, fileB);
    }
  };

  const handleFileBUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const text = await file.text();
      setFileBName(file.name);
      updateState(fileA, text);
    }
  };
  
  const handleLineCopy = (line: DiffLine, direction: 'left' | 'right') => {
    const linesA = fileA.split('\n');
    const linesB = fileB.split('\n');
    let newA = [...linesA];
    let newB = [...linesB];

    if (direction === 'left') { // copy right to left
      const rightText = line.rightText ?? '';
      if(line.leftNum !== undefined && line.rightNum !== undefined) { // modification
        newA[line.leftNum - 1] = rightText;
      } else if (line.leftNum === undefined) { // addition, so we are inserting into A
        const insertAt = line.rightNum !== undefined ? Math.min(line.rightNum - 1, newA.length) : newA.length;
        newA.splice(insertAt, 0, rightText);
      } else { // deletion from A, so we are undeleting it (by re-adding)
        newA.splice(line.leftNum - 1, 0, line.leftText ?? '');
      }
    } else { // copy left to right
      const leftText = line.leftText ?? '';
      if(line.leftNum !== undefined && line.rightNum !== undefined) { // modification
        newB[line.rightNum - 1] = leftText;
      } else if (line.rightNum === undefined) { // deletion from A, now adding to B
        const insertAt = line.leftNum !== undefined ? Math.min(line.leftNum-1, newB.length) : newB.length;
        newB.splice(insertAt, 0, leftText);
      } else { // addition to B, so we are undeleting it (by re-adding)
         newB.splice(line.rightNum-1, 0, line.rightText ?? '');
      }
    }
    updateState(newA.join('\n'), newB.join('\n'));
  }

  const handleFullCopy = (direction: 'left' | 'right') => {
    if (direction === 'left') {
        updateState(fileB, fileB);
    } else {
        updateState(fileA, fileA);
    }
  }

  const handleUndo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
    }
  };
  
  const handleClear = () => {
    const initialState = { fileA: '// Upload or paste File A', fileB: '// Upload or paste File B' };
    setHistory([initialState]);
    setHistoryIndex(0);
    sessionStorage.removeItem('textComparisonA');
    sessionStorage.removeItem('textComparisonB');
    sessionStorage.removeItem('textComparisonAName');
    sessionStorage.removeItem('textComparisonBName');
    setFileAName('file_a.txt');
    setFileBName('file_b.txt');
  };

  const handleSave = (content: string, fileName: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };


  useEffect(() => {
    if (fileA === null || fileB === null) return;
    const linesA = fileA.split('\n');
    const linesB = fileB.split('\n');
    setDiffs(diff(linesA, linesB));
  }, [fileA, fileB]);

  const filteredDiffs =
    filter === 'diff'
      ? diffs.filter((line) => line.type !== 'unchanged')
      : diffs;

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
            <CardTitle>Text File Comparison</CardTitle>
            <Button variant="ghost" size="sm" onClick={handleClear}>
                <Trash2 className="mr-2 h-4 w-4" /> Clear
            </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="flex flex-col gap-2">
            <input type="file" ref={fileAInputRef} style={{display: 'none'}} onChange={handleFileAUpload} />
            <div className="flex justify-between items-center flex-wrap gap-2">
                 <Button variant="outline" onClick={() => fileAInputRef.current?.click()}>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload
                </Button>
                <Input
                    type="text"
                    value={fileAName}
                    onChange={(e) => setFileAName(e.target.value)}
                    className="w-auto flex-1 min-w-0"
                    aria-label="File A name"
                />
                <div className="flex gap-2">
                    <Button variant="ghost" size="icon" onClick={() => handleFullCopy('left')} title="Copy all from right">
                        <Copy className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="icon" onClick={() => handleSave(fileA, fileAName)} title="Save file A">
                        <Download className="h-4 w-4" />
                    </Button>
                </div>
            </div>
            <Textarea
              value={fileA}
              onChange={(e) => updateState(e.target.value, fileB)}
              className="border rounded-md p-4 bg-muted/20 h-48 font-mono text-sm"
              aria-label="File A content"
            />
          </div>
          <div className="flex flex-col gap-2">
            <input type="file" ref={fileBInputRef} style={{display: 'none'}} onChange={handleFileBUpload} />
             <div className="flex justify-between items-center flex-wrap gap-2">
                <Button variant="outline" onClick={() => fileBInputRef.current?.click()}>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload
                </Button>
                <Input
                    type="text"
                    value={fileBName}
                    onChange={(e) => setFileBName(e.target.value)}
                    className="w-auto flex-1 min-w-0"
                    aria-label="File B name"
                />
                 <div className="flex gap-2">
                    <Button variant="ghost" size="icon" onClick={() => handleFullCopy('right')} title="Copy all from left">
                        <Copy className="h-4 w-4" />
                    </Button>
                     <Button variant="outline" size="icon" onClick={() => handleSave(fileB, fileBName)} title="Save file B">
                        <Download className="h-4 w-4" />
                    </Button>
                </div>
            </div>
             <Textarea
              value={fileB}
              onChange={(e) => updateState(fileA, e.target.value)}
              className="border rounded-md p-4 bg-muted/20 h-48 font-mono text-sm"
              aria-label="File B content"
            />
          </div>
        </div>
         <div className="flex justify-center gap-2 mb-6">
            <Button variant={filter === 'all' ? 'default' : 'outline'} onClick={() => setFilter('all')}>All</Button>
            <Button variant={filter === 'diff' ? 'default' : 'outline'} onClick={() => setFilter('diff')}>Diff</Button>
            <Button variant="outline" onClick={handleUndo} disabled={historyIndex <= 0}><Undo className="mr-2 h-4 w-4" />Undo</Button>
            <Button variant="outline" onClick={handleRedo} disabled={historyIndex >= history.length - 1}><Redo className="mr-2 h-4 w-4" />Redo</Button>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] border rounded-lg overflow-hidden font-mono text-sm">
          <div className="sticky top-0 bg-muted/50 p-2 border-b font-semibold text-center">File A</div>
          <div className="sticky top-0 bg-muted/50 p-2 border-b border-l"></div>
          <div className="sticky top-0 bg-muted/50 p-2 border-b font-semibold text-center border-l">File B</div>
          
          {filteredDiffs.map((line, index) => (
            <React.Fragment key={index}>
              {/* File A side */}
              <div className={`grid grid-cols-[auto_1fr] group/left ${line.type === 'added' ? 'bg-background' : line.type === 'deleted' || line.type === 'modified' ? 'bg-destructive/10' : 'bg-background'}`}>
                  <div className="px-2 min-h-[1.75rem] flex items-center justify-end select-none text-muted-foreground text-right border-r">
                    {line.leftNum}
                  </div>
                  <div className="px-2 min-h-[1.75rem] flex items-center">
                    <pre className="whitespace-pre-wrap">{line.type !== 'added' ? line.leftText ?? line.text : ''}</pre>
                  </div>
              </div>

              {/* Gutter with copy buttons */}
               <div className="bg-muted/20 border-l relative flex items-center justify-center hover:bg-muted transition-colors">
                {(line.type === 'modified' || line.type === 'added' || line.type === 'deleted') && (
                    <div className="flex flex-col gap-1 opacity-0 group-hover/left:opacity-100 group-hover/right:opacity-100 transition-opacity">
                         <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => handleLineCopy(line, 'right')} title="Copy to right">
                           <ArrowRight className="h-3 w-3" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => handleLineCopy(line, 'left')} title="Copy to left">
                           <ArrowLeft className="h-3 w-3" />
                        </Button>
                    </div>
                )}
               </div>

              {/* File B side */}
              <div className={`grid grid-cols-[auto_1fr] group/right border-l ${line.type === 'deleted' ? 'bg-background' : line.type === 'added' || line.type === 'modified' ? 'bg-accent/10' : 'bg-background'}`}>
                 <div className="px-2 min-h-[1.75rem] flex items-center justify-end select-none text-muted-foreground text-right border-r">
                    {line.rightNum}
                  </div>
                  <div className="px-2 min-h-[1.75rem] flex items-center">
                     <pre className="whitespace-pre-wrap">{line.type !== 'deleted' ? line.rightText ?? line.text : ''}</pre>
                  </div>
              </div>
            </React.Fragment>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
