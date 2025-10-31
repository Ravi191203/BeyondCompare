'use client';

import React, { ChangeEvent, useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, ArrowRight, Upload } from 'lucide-react';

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

export default function TextComparison() {
  const [fileA, setFileA] = useState('// Upload or paste File A');
  const [fileB, setFileB] = useState('// Upload or paste File B');
  const [diffs, setDiffs] = useState<DiffLine[]>([]);
  const [filter, setFilter] = useState<'all' | 'diff'>('all');

  const fileAInputRef = useRef<HTMLInputElement>(null);
  const fileBInputRef = useRef<HTMLInputElement>(null);

  const handleFileAUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const text = await file.text();
      setFileA(text);
    }
  };

  const handleFileBUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const text = await file.text();
      setFileB(text);
    }
  };
  
  const handleCopy = (line: DiffLine, direction: 'left' | 'right') => {
    if (direction === 'left') { // copy right to left
        setFileA(fileA.replace(line.leftText ?? '', line.rightText ?? ''));
    } else { // copy left to right
        setFileB(fileB.replace(line.rightText ?? '', line.leftText ?? ''));
    }
  }

  useEffect(() => {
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
        <CardTitle>Text File Comparison</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <input type="file" ref={fileAInputRef} style={{display: 'none'}} onChange={handleFileAUpload} />
          <Button variant="outline" onClick={() => fileAInputRef.current?.click()}>
            <Upload className="mr-2 h-4 w-4" />
            Upload File A
          </Button>
          <input type="file" ref={fileBInputRef} style={{display: 'none'}} onChange={handleFileBUpload} />
          <Button variant="outline" onClick={() => fileBInputRef.current?.click()}>
            <Upload className="mr-2 h-4 w-4" />
            Upload File B
          </Button>
        </div>
         <div className="flex justify-center gap-2 mb-6">
            <Button variant={filter === 'all' ? 'default' : 'outline'} onClick={() => setFilter('all')}>All</Button>
            <Button variant={filter === 'diff' ? 'default' : 'outline'} onClick={() => setFilter('diff')}>Diff</Button>
        </div>
        <div className="grid grid-cols-[auto,1fr,auto,1fr] border rounded-lg overflow-hidden font-mono text-sm group/diff">
          <div className="sticky top-0 bg-muted/50 p-2 border-b font-semibold col-span-2 text-center">File A</div>
          <div className="sticky top-0 bg-muted/50 p-2 border-b font-semibold col-span-2 text-center border-l">File B</div>
          
          {filteredDiffs.map((line, index) => (
            <React.Fragment key={index}>
              {/* Line numbers for File A */}
              <div className={`bg-muted/20 select-none text-muted-foreground text-right border-r relative ${line.type === 'added' ? '' : line.type === 'deleted' || line.type === 'modified' ? 'bg-destructive/10' : ''}`}>
                <div className="px-2 min-h-[1.75rem] flex items-center justify-end">
                  {line.type !== 'added' ? line.leftNum : ''}
                </div>
                 {line.type === 'modified' && (
                     <div className="absolute top-1/2 -translate-y-1/2 right-full mr-1 opacity-0 group-hover/diff:opacity-100">
                        <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => handleCopy(line, 'left')}>
                           <ArrowLeft className="h-3 w-3" />
                        </Button>
                    </div>
                )}
              </div>

              {/* Content for File A */}
              <div className={`${line.type === 'added' ? '' : line.type === 'deleted' || line.type === 'modified' ? 'bg-destructive/10' : 'bg-background'}`}>
                <div className="px-2 min-h-[1.75rem] flex items-center">
                  <pre className="whitespace-pre-wrap">{line.type !== 'added' ? line.leftText ?? line.text : ''}</pre>
                </div>
              </div>

              {/* Line numbers for File B */}
              <div className={`bg-muted/20 select-none text-muted-foreground text-right border-x relative ${line.type === 'deleted' ? '' : line.type === 'added' || line.type === 'modified' ? 'bg-accent/10' : ''}`}>
                <div className="px-2 min-h-[1.75rem] flex items-center justify-end">
                  {line.type !== 'deleted' ? line.rightNum : ''}
                </div>
                 {line.type === 'modified' && (
                    <div className="absolute top-1/2 -translate-y-1/2 left-full ml-1 opacity-0 group-hover/diff:opacity-100">
                        <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => handleCopy(line, 'right')}>
                           <ArrowRight className="h-3 w-3" />
                        </Button>
                    </div>
                )}
              </div>

              {/* Content for File B */}
              <div className={`${line.type === 'deleted' ? '' : line.type === 'added' || line.type === 'modified' ? 'bg-accent/10' : 'bg-background'}`}>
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
