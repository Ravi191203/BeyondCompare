'use client';

import React, { ChangeEvent, useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, ArrowRight, Upload, Copy } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';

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
  
  const handleLineCopy = (line: DiffLine, direction: 'left' | 'right') => {
    const linesA = fileA.split('\n');
    const linesB = fileB.split('\n');

    if (direction === 'left' && line.leftNum !== undefined) { // copy right to left
        linesA[line.leftNum - 1] = line.rightText ?? '';
        setFileA(linesA.join('\n'));
    } else if (direction === 'right' && line.rightNum !== undefined) { // copy left to right
        linesB[line.rightNum - 1] = line.leftText ?? '';
        setFileB(linesB.join('\n'));
    }
  }

  const handleFullCopy = (direction: 'left' | 'right') => {
    if (direction === 'left') {
        setFileA(fileB);
    } else {
        setFileB(fileA);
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
          <div className="flex flex-col gap-2">
            <input type="file" ref={fileAInputRef} style={{display: 'none'}} onChange={handleFileAUpload} />
            <div className="flex justify-between items-center">
                 <Button variant="outline" onClick={() => fileAInputRef.current?.click()}>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload File A
                </Button>
                <Button variant="ghost" size="sm" onClick={() => handleFullCopy('left')}>
                    <Copy className="mr-2 h-4 w-4" />
                    Copy all from right
                </Button>
            </div>
            <Textarea
              value={fileA}
              onChange={(e) => setFileA(e.target.value)}
              className="border rounded-md p-4 bg-muted/20 h-48 font-mono text-sm"
              aria-label="File A content"
            />
          </div>
          <div className="flex flex-col gap-2">
            <input type="file" ref={fileBInputRef} style={{display: 'none'}} onChange={handleFileBUpload} />
             <div className="flex justify-between items-center">
                <Button variant="outline" onClick={() => fileBInputRef.current?.click()}>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload File B
                </Button>
                 <Button variant="ghost" size="sm" onClick={() => handleFullCopy('right')}>
                    <Copy className="mr-2 h-4 w-4" />
                    Copy all from left
                </Button>
            </div>
             <Textarea
              value={fileB}
              onChange={(e) => setFileB(e.target.value)}
              className="border rounded-md p-4 bg-muted/20 h-48 font-mono text-sm"
              aria-label="File B content"
            />
          </div>
        </div>
         <div className="flex justify-center gap-2 mb-6">
            <Button variant={filter === 'all' ? 'default' : 'outline'} onClick={() => setFilter('all')}>All</Button>
            <Button variant={filter === 'diff' ? 'default' : 'outline'} onClick={() => setFilter('diff')}>Diff</Button>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] border rounded-lg overflow-hidden font-mono text-sm">
          <div className="sticky top-0 bg-muted/50 p-2 border-b font-semibold text-center">File A</div>
          <div className="sticky top-0 bg-muted/50 p-2 border-b border-l"></div>
          <div className="sticky top-0 bg-muted/50 p-2 border-b font-semibold text-center border-l">File B</div>
          
          {filteredDiffs.map((line, index) => (
            <React.Fragment key={index}>
              {/* File A side */}
              <div className={`grid grid-cols-[auto_1fr] group/left ${line.type === 'added' ? '' : line.type === 'deleted' || line.type === 'modified' ? 'bg-destructive/10' : 'bg-background'}`}>
                  <div className="px-2 min-h-[1.75rem] flex items-center justify-end select-none text-muted-foreground text-right border-r">
                    {line.type !== 'added' ? line.leftNum : ''}
                  </div>
                  <div className="px-2 min-h-[1.75rem] flex items-center">
                    <pre className="whitespace-pre-wrap">{line.type !== 'added' ? line.leftText ?? line.text : ''}</pre>
                  </div>
              </div>

              {/* Gutter with copy buttons */}
               <div className="bg-muted/20 border-l relative flex items-center justify-center">
                {line.type === 'modified' && (
                    <div className="flex flex-col gap-1 opacity-0 group-hover/left:opacity-100 group-hover/right:opacity-100 transition-opacity">
                         <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => handleLineCopy(line, 'left')}>
                           <ArrowLeft className="h-3 w-3" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => handleLineCopy(line, 'right')}>
                           <ArrowRight className="h-3 w-3" />
                        </Button>
                    </div>
                )}
               </div>

              {/* File B side */}
              <div className={`grid grid-cols-[auto_1fr] group/right border-l ${line.type === 'deleted' ? '' : line.type === 'added' || line.type === 'modified' ? 'bg-accent/10' : 'bg-background'}`}>
                 <div className="px-2 min-h-[1.75rem] flex items-center justify-end select-none text-muted-foreground text-right border-r">
                    {line.type !== 'deleted' ? line.rightNum : ''}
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
