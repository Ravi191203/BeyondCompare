'use client';

import React, { useState, useEffect } from 'react';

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
    } else if (i > 0 && (j === 0 || matrix[i][j - 1] < matrix[i][j - 1])) {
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

type DiffViewerProps = {
  fileAContent: string;
  fileBContent: string;
  fileNameA: string;
  fileNameB: string;
};

export default function DiffViewer({ fileAContent, fileBContent, fileNameA, fileNameB }: DiffViewerProps) {
  const [diffs, setDiffs] = useState<DiffLine[]>([]);
  
  useEffect(() => {
    const linesA = fileAContent.split('\n');
    const linesB = fileBContent.split('\n');
    setDiffs(diff(linesA, linesB));
  }, [fileAContent, fileBContent]);


  return (
    <div className="grid grid-cols-[1fr_auto_1fr] border rounded-lg overflow-hidden font-mono text-sm h-full">
        <div className="sticky top-0 bg-muted/50 p-2 border-b font-semibold text-center">{fileNameA}</div>
        <div className="sticky top-0 bg-muted/50 p-2 border-b border-l"></div>
        <div className="sticky top-0 bg-muted/50 p-2 border-b font-semibold text-center border-l">{fileNameB}</div>
        
        <div className="flex flex-col h-full overflow-auto">
        {diffs.map((line, index) => (
            <React.Fragment key={`a-${index}`}>
            <div className={`grid grid-cols-[auto_1fr] group/left ${line.type === 'added' ? 'bg-background' : line.type === 'deleted' || line.type === 'modified' ? 'bg-red-500/10' : 'bg-background'}`}>
                <div className="px-2 min-h-[1.75rem] flex items-center justify-end select-none text-muted-foreground text-right border-r">
                {line.leftNum}
                </div>
                <div className="px-2 min-h-[1.75rem] flex items-center">
                <pre className="whitespace-pre-wrap">{line.type !== 'added' ? line.leftText ?? line.text : ''}</pre>
                </div>
            </div>
            </React.Fragment>
        ))}
        </div>

        <div className="bg-muted/20 border-l relative flex flex-col items-center hover:bg-muted transition-colors">
            {/* This is the gutter, it's empty as we don't have copy actions here */}
        </div>

        <div className="flex flex-col h-full overflow-auto">
        {diffs.map((line, index) => (
             <React.Fragment key={`b-${index}`}>
             <div className={`grid grid-cols-[auto_1fr] group/right border-l ${line.type === 'deleted' ? 'bg-background' : line.type === 'added' || line.type === 'modified' ? 'bg-green-500/10' : 'bg-background'}`}>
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
    </div>
  );
}
